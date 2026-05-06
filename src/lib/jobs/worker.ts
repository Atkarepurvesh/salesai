// src/lib/jobs/worker.ts
//
// Email → Lead Pipeline Worker — SalesAI
// ──────────────────────────────────────
//
// FULL PIPELINE FLOW:
// ═══════════════════════════════════════════════════════════
//
//  [Gmail INBOX]
//      ↓
//  fetchAndProcess(20)          ← IMAP se 20 unread emails fetch + mark as read
//      ↓
//  parseEmailBatch()            ← AI parser: HOT / WARM / COLD classify karo
//      ↓
//  isLead === false?            ← Spam/newsletter? → SKIP karo
//      ↓
//  Duplicate check              ← Same email already DB mein? → UPDATE karo
//      ↓
//  prisma.lead.create()         ← Naya lead save karo with score + category
//      ↓
//  prisma.emailLog.create()     ← Original email ka record save karo
//      ↓
//  Console log                  ← HOT / WARM / COLD lead detected!
//
// ═══════════════════════════════════════════════════════════
//
// USAGE:
//   Manual:  runWorker()           ← ek baar chalao
//   Auto:    startWorker()         ← har 5 min cron se chalao
//
// REQUIRED .env variables:
//   IMAP_HOST     = imap.gmail.com
//   IMAP_PORT     = 993
//   IMAP_USER     = yourname@gmail.com
//   IMAP_PASSWORD = your-16-char-app-password

import { fetchAndProcess }   from "@/lib/email/reader";
import { parseEmailBatch }   from "@/lib/ai/parser";
import prisma                from "@/lib/prisma";
import type { LeadCategory } from "@/lib/ai/parser";
import { classifyLead } from "@/lib/ai/parser";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WorkerResult {
  totalFetched: number;
  totalLeads: number;
  hotLeads: number;
  warmLeads: number;
  coldLeads: number;
  saved: number;
  updated: number;
  skipped: number;
  errors: number;
  durationSeconds: string;
}

// ─── Guard: ek waqt mein sirf ek worker instance chale ───────────────────────
//
// WHY: Agar cron job 5 min mein fire karta hai aur pehli run abhi bhi
// chal rahi hai, toh doosri run duplicate leads bana sakti hai.
// isRunning flag se yeh prevent hota hai.

let isRunning = false;

// ─── Category Logger ─────────────────────────────────────────────────────────
//
// HOT / WARM / COLD ke liye alag log format
// Sales team ko terminal mein clearly dikhna chahiye kaunsa lead kitna important hai

function logLeadCategory(
  category: LeadCategory,
  name: string,
  email: string,
  score: number
): void {
  if (category === "HOT") {
    console.log(
      `[worker] 🔥 HOT lead detected! ` +
      `Name: "${name}" | Email: ${email} | Score: ${score}/100 ` +
      `← Act NOW — call or email within 1 hour`
    );
  } else if (category === "WARM") {
    console.log(
      `[worker] 🌤  WARM lead detected. ` +
      `Name: "${name}" | Email: ${email} | Score: ${score}/100 ` +
      `← Follow up within 24 hours`
    );
  } else {
    console.log(
      `[worker] ❄️  COLD lead detected. ` +
      `Name: "${name}" | Email: ${email} | Score: ${score}/100 ` +
      `← Add to drip campaign`
    );
  }
}

// ─── Duplicate Check ─────────────────────────────────────────────────────────
//
// WHY DUPLICATE CHECK:
//   Gmail inbox mein same sender baar baar email kar sakta hai.
//   Har email pe naya lead banana galat hai — ek sender = ek lead.
//
// HOW IT WORKS:
//   Step 1: Email address se existing lead dhundho
//   Step 2: Agar mila → update karo (status, aiScore, notes)
//   Step 3: Agar nahi mila → naya lead banao
//
// SAME CONTENT CHECK:
//   Agar same email address se same subject aaya hai → completely skip karo
//   Yeh exact duplicate prevention hai (e.g., email forwarded twice)

async function checkDuplicate(
  email: string,
  subject: string
): Promise<{
  isDuplicate: boolean;
  existingLeadId?: string;
  isSameContent?: boolean;
}> {
  // No email → can't check duplicate
  if (!email) return { isDuplicate: false };

  // Find lead by email address
  const existingLead = await prisma.lead.findFirst({
    where: { email: email.toLowerCase() },
    include: {
      emails: {
        orderBy: { sentAt: "desc" },
        take: 1,
      },
    },
  });

  if (!existingLead) {
    return { isDuplicate: false };
  }

  // Check if same subject/content already logged
  const lastEmail = existingLead.emails[0];
  const isSameContent =
    lastEmail?.subject?.toLowerCase() === subject?.toLowerCase();

  return {
    isDuplicate: true,
    existingLeadId: existingLead.id,
    isSameContent,
  };
}

// ─── Save New Lead ────────────────────────────────────────────────────────────
//
// Fields we save:
//   name       → AI se extracted (ya "Unknown" agar nahi mila)
//   email      → AI se extracted sender email
//   source     → "EMAIL" (enum value from schema)
//   status     → "CONTACTED" (kyunki unhone email kiya = already contacted us)
//   priority   → HOT=URGENT, WARM=HIGH, COLD=MEDIUM
//   aiScore    → 0-100 score from parser
//   aiSummary  → AI ka reasoning (why this score)
//   notes      → email body preview (first 500 chars)
//
// assignedToId:
//   Production mein: email domain se user match karo
//   Abhi: pehla admin user lo

async function saveNewLead(data: {
  name: string;
  email: string;
  subject: string;
  body: string;
  aiScore: number;
  category: LeadCategory;
  reasoning: string;
  matchedKeywords: string[];
}): Promise<string | null> {
  // Default user dhundho (pehla admin/user)
  const defaultUser = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!defaultUser) {
    console.error(
      "[worker] ❌ No user found in DB — " +
      "Pehle /api/auth/signup se ek user banao"
    );
    return null;
  }

  // Priority mapping based on category
  // HOT leads = URGENT priority (call karo abhi)
  // WARM leads = HIGH priority (24 hrs mein contact)
  // COLD leads = MEDIUM priority (drip campaign)
  const priorityMap = {
    HOT: "URGENT",
    WARM: "HIGH",
    COLD: "MEDIUM",
  } as const;

  // Notes mein email body ka preview + AI keywords save karo
  // Taaki sales rep email khole bina lead samjhe
  const notesContent = [
    `📧 Subject: ${data.subject}`,
    `🤖 AI Category: ${data.category} (Score: ${data.aiScore}/100)`,
    `🎯 Keywords: ${data.matchedKeywords.join(", ") || "none"}`,
    `💡 AI Reasoning: ${data.reasoning}`,
    `📝 Email Preview: ${data.body.substring(0, 300)}${data.body.length > 300 ? "..." : ""}`,
  ].join("\n\n");

  // Create lead in database
  const lead = await prisma.lead.create({
    data: {
      // Contact info
      name:    data.name || "Unknown Contact",
      email:   data.email.toLowerCase(),

      // Source tracking
      // "EMAIL" = auto-detected from inbox
      // Helps sales team know this came from email pipeline, not manual entry
      source:  "EMAIL",

      // Status = CONTACTED because they emailed us first
      // They reached out → they are already in contact with us
      status:  "CONTACTED",

      // Priority based on HOT/WARM/COLD
      priority: priorityMap[data.category],

      // AI scoring
      aiScore:   data.aiScore,
      aiSummary: data.reasoning,

      // Notes with full context
      notes: notesContent,

      // Assign to default user
      assignedToId: defaultUser.id,
    },
  });

  return lead.id;
}

// ─── Update Existing Lead ─────────────────────────────────────────────────────
//
// Agar same email address se dobara email aaya:
//   - aiScore update karo (latest email se)
//   - notes append karo (history rakhni hai)
//   - status "CONTACTED" pe rakh agar "NEW" tha

async function updateExistingLead(
  leadId: string,
  data: {
    aiScore: number;
    category: LeadCategory;
    reasoning: string;
    subject: string;
  }
): Promise<void> {
  const existing = await prisma.lead.findUnique({
    where: { id: leadId },
    select: { notes: true, status: true, aiScore: true },
  });

  if (!existing) return;

  // Only update aiScore if new score is higher
  // (don't downgrade a HOT lead if they send a vague follow-up)
  const newScore = Math.max(existing.aiScore || 0, data.aiScore);

  const appendedNote = `\n\n--- Follow-up Email ---\n📧 Subject: ${data.subject}\n🤖 New Score: ${data.aiScore} | Category: ${data.category}\n💡 ${data.reasoning}`;

  await prisma.lead.update({
    where: { id: leadId },
    data: {
      aiScore:   newScore,
      aiSummary: data.reasoning,
      status:    existing.status === "NEW" ? "CONTACTED" : existing.status,
      notes:     (existing.notes || "") + appendedNote,
    },
  });
}

// ─── Save Email Log ───────────────────────────────────────────────────────────
//
// Har incoming email ka record rakhte hain — even if lead already existed.
// Yeh conversation history ke liye hai.
// Lead detail page pe saari emails dikhti hain.

async function saveEmailLog(leadId: string, data: {
  from: string;
  subject: string;
  body: string;
}): Promise<void> {
  await prisma.emailLog.create({
    data: {
      leadId,
      to:      data.from,    // "to" field = sender ka email (from their perspective, they sent TO us)
      subject: data.subject,
      body:    data.body.substring(0, 2000), // Limit body size
      status:  "SENT",       // Lead ne bheja tha
    },
  });
}

// ─── Main Worker Function ─────────────────────────────────────────────────────

/**
 * runWorker
 *
 * Poora email → lead pipeline ek baar chalata hai.
 * Returns WorkerResult — summary of what happened this run.
 */
export async function runWorker(): Promise<WorkerResult> {
  // ── Guard check ───────────────────────────────────────────────────────────
  if (isRunning) {
    console.log("[worker] ⚠️  Already running — skipping this trigger");
    return {
      totalFetched: 0, totalLeads: 0, hotLeads: 0,
      warmLeads: 0, coldLeads: 0, saved: 0,
      updated: 0, skipped: 0, errors: 0,
      durationSeconds: "0.0",
    };
  }

  isRunning = true;
  const startTime = Date.now();

  // Result counters — track karo kya hua is run mein
  const result: WorkerResult = {
    totalFetched: 0, totalLeads: 0, hotLeads: 0,
    warmLeads: 0, coldLeads: 0, saved: 0,
    updated: 0, skipped: 0, errors: 0,
    durationSeconds: "0.0",
  };

  console.log(`\n[worker] ${"═".repeat(50)}`);
  console.log(`[worker] ▶  Pipeline started at ${new Date().toISOString()}`);
  console.log(`[worker] ${"═".repeat(50)}`);

  try {

    // ══════════════════════════════════════════════════
    // STEP 1 — Gmail se emails fetch karo
    // ══════════════════════════════════════════════════
    //
    // fetchAndProcess():
    //   - IMAP se connect karta hai (imap.gmail.com:993)
    //   - 20 latest UNSEEN emails fetch karta hai
    //   - Unhe SEEN mark karta hai (taaki dobara process na ho)
    //   - Returns: ParsedEmail[] — { uid, subject, from, fromName, body, receivedAt }

    console.log("[worker] 📬 Step 1: Fetching emails from Gmail...");

    const emails = await fetchAndProcess(20);
    result.totalFetched = emails.length;

    console.log(`[worker] 📬 Fetched ${emails.length} unread email(s)`);

    // Koi email nahi → done
    if (emails.length === 0) {
      console.log("[worker] ✅ Inbox empty — nothing to process");
      return result;
    }

    // ══════════════════════════════════════════════════
    // STEP 2 — AI se har email parse karo
    // ══════════════════════════════════════════════════
    //
    // parseEmailBatch():
    //   - Har email ke liye parseEmailForLead() chalata hai
    //   - HOT / WARM / COLD classify karta hai
    //   - aiScore (0-100) calculate karta hai
    //   - Name + email extract karta hai
    //   - Non-leads (isLead=false) filter kar deta hai
    //   - Returns sorted array — HOT leads pehle

    console.log("[worker] 🤖 Step 2: Running AI parser on all emails...");

    // Batch input format mein convert karo
    const batchInput = emails.map((email) => ({
      body:        email.body,
      senderEmail: email.from,
      senderName:  email.fromName,
    }));

    const parsedLeads = await parseEmailBatch(batchInput);
    result.totalLeads = parsedLeads.length;

    // Count by category
    result.hotLeads  = parsedLeads.filter((p) => p.category === "HOT").length;
    result.warmLeads = parsedLeads.filter((p) => p.category === "WARM").length;
    result.coldLeads = parsedLeads.filter((p) => p.category === "COLD").length;

    const skippedCount = emails.length - parsedLeads.length;
    console.log(
      `[worker] 🤖 AI done — ` +
      `${parsedLeads.length} lead(s) detected ` +
      `(${result.hotLeads} HOT 🔥 | ${result.warmLeads} WARM 🌤 | ${result.coldLeads} COLD ❄️) ` +
      `| ${skippedCount} non-lead(s) skipped`
    );

    // ══════════════════════════════════════════════════
    // STEP 3 — Har lead ko DB mein save karo
    // ══════════════════════════════════════════════════

    console.log("[worker] 💾 Step 3: Saving leads to database...");

    for (const parsedLead of parsedLeads) {
      // Original email data (for saving EmailLog)
      const originalEmail = emails[parsedLead.originalIndex];

      try {
        // Log the category clearly
        logLeadCategory(
          parsedLead.category,
          parsedLead.extractedName || originalEmail.fromName,
          parsedLead.extractedEmail || originalEmail.from,
          parsedLead.aiScore
        );

        // ── Duplicate check ──────────────────────────
        //
        // Same email address pe multiple emails aa sakti hain.
        // Har baar naya lead banana galat hai.
        // Pehle check karo — exist karta hai?

        const leadEmail =
          parsedLead.extractedEmail ||
          originalEmail.from;

        const duplicate = await checkDuplicate(
          leadEmail,
          originalEmail.subject
        );

        // CASE 1: Exact same content already processed → completely skip
        if (duplicate.isDuplicate && duplicate.isSameContent) {
          console.log(
            `[worker] ⏭  Exact duplicate skipped: ` +
            `"${originalEmail.subject}" from ${leadEmail}`
          );
          result.skipped++;
          continue;
        }

        // CASE 2: Same email, different content → update existing lead
        if (duplicate.isDuplicate && duplicate.existingLeadId) {
          await updateExistingLead(duplicate.existingLeadId, {
            aiScore:   parsedLead.aiScore,
            category:  parsedLead.category,
            reasoning: parsedLead.reasoning,
            subject:   originalEmail.subject,
          });

          // Save this email to the lead's email history
          await saveEmailLog(duplicate.existingLeadId, {
            from:    leadEmail,
            subject: originalEmail.subject,
            body:    originalEmail.body,
          });

          console.log(
            `[worker] 🔄 Existing lead updated: ${leadEmail} ` +
            `| New score: ${parsedLead.aiScore} | Category: ${parsedLead.category}`
          );
          result.updated++;
          continue;
        }

        // CASE 3: Brand new lead → create in DB
        const leadId = await saveNewLead({
          name:            parsedLead.extractedName || originalEmail.fromName,
          email:           leadEmail,
          subject:         originalEmail.subject,
          body:            originalEmail.body,
          aiScore:         parsedLead.aiScore,
          category:        parsedLead.category,
          reasoning:       parsedLead.reasoning,
          matchedKeywords: parsedLead.matchedKeywords,
        });

        if (!leadId) {
          result.errors++;
          continue;
        }

        // Save email log for new lead
        await saveEmailLog(leadId, {
          from:    leadEmail,
          subject: originalEmail.subject,
          body:    originalEmail.body,
        });

        console.log(
          `[worker] ✅ Lead saved: "${parsedLead.extractedName || "Unknown"}" ` +
          `(${leadEmail}) | Score: ${parsedLead.aiScore} | Source: EMAIL`
        );

        result.saved++;

      } catch (leadErr) {
        // Ek lead fail ho toh pipeline rukti nahi — agle pe jao
        console.error(
          `[worker] ❌ Error processing lead (${originalEmail.from}):`,
          leadErr instanceof Error ? leadErr.message : leadErr
        );
        result.errors++;
      }

    } // end for loop

  } catch (pipelineErr) {
    // Top-level error — IMAP ya AI fail ho gaya
    console.error(
      "[worker] ❌ Pipeline error:",
      pipelineErr instanceof Error
        ? pipelineErr.message
        : String(pipelineErr)
    );
  } finally {
    // Hamesha isRunning reset karo
    isRunning = false;
    result.durationSeconds = ((Date.now() - startTime) / 1000).toFixed(1);

    // Final summary
    console.log(`\n[worker] ${"─".repeat(50)}`);
    console.log(`[worker] 📊 Pipeline Summary:`);
    console.log(`[worker]    Emails fetched : ${result.totalFetched}`);
    console.log(`[worker]    Leads detected : ${result.totalLeads} (${result.hotLeads}🔥 ${result.warmLeads}🌤 ${result.coldLeads}❄️)`);
    console.log(`[worker]    Saved (new)    : ${result.saved}`);
    console.log(`[worker]    Updated        : ${result.updated}`);
    console.log(`[worker]    Skipped        : ${result.skipped}`);
    console.log(`[worker]    Errors         : ${result.errors}`);
    console.log(`[worker]    Duration       : ${result.durationSeconds}s`);
    console.log(`[worker] ${"─".repeat(50)}\n`);
  }

  return result;
}

// ─── API Route Handler ────────────────────────────────────────────────────────
//
// Yeh function Next.js API route se call hoga
// POST /api/worker/run → manual trigger
//
// Usage in route.ts:
//   import { triggerWorker } from "@/lib/jobs/worker"
//   export async function POST() {
//     const result = await triggerWorker()
//     return NextResponse.json(result)
//   }

export async function triggerWorker(): Promise<WorkerResult> {
  return await runWorker();
}

// ─── Cron Scheduler ───────────────────────────────────────────────────────────
//
// startWorker():
//   - Har 5 minute mein runWorker() automatically chalata hai
//   - node-cron use karta hai
//   - App startup pe call karo
//
// WHEN TO USE:
//   Development  → Manual trigger (runWorker()) prefer karo
//   Production   → startWorker() ko app startup mein call karo
//
// HOW TO START IN PRODUCTION:
//   src/app/api/worker/start/route.ts mein:
//     import { startWorker } from "@/lib/jobs/worker"
//     startWorker()

export async function startWorker(): Promise<void> {
  try {
    const { default: cron } = await import("node-cron");

    console.log("[worker] 🕐 Cron scheduler started — every 5 minutes");

    // */5 * * * * = har 5 minute mein run karo
    cron.schedule("*/5 * * * *", async () => {
      console.log("[worker] ⏰ Cron trigger fired");
      await runWorker();
    });

    // Pehli run abhi karo (startup pe)
    console.log("[worker] 🚀 Running initial pipeline on startup...");
    await runWorker();

  } catch {
    console.warn(
      "[worker] ⚠️  node-cron not available — use manual trigger instead"
    );
    console.warn(
      "[worker] Install: npm install node-cron @types/node-cron"
    );
  }
}