// src/lib/ai/parser.ts
//
// AI Email Parser — SalesAI
//
// PURPOSE:
//   Takes raw email text as input and returns a structured lead analysis object.
//   This parser does TWO things:
//     1. Decides if the email is a potential sales lead (isLead)
//     2. Classifies the lead as HOT, WARM, or COLD with an AI score (0-100)
//
// HOW CLASSIFICATION WORKS:
//   We scan the email text for "intent signals" — specific keywords and phrases
//   that indicate how serious the sender is about buying/engaging.
//
//   HOT  (score 80-100) → Urgent buying signals. The person needs something NOW.
//                         Keywords: urgent, bulk order, quotation, immediately, price needed
//
//   WARM (score 40-79)  → Interested but exploring. Not ready to buy yet.
//                         Keywords: price, details, information, inquiry, interested
//
//   COLD (score 0-39)   → Vague, unclear, or low-intent emails.
//                         No clear buying signal detected.
//
// HOW SCORING WORKS:
//   Base score starts at 0.
//   Each keyword match adds points (HOT keywords = +15, WARM keywords = +8).
//   Additional signals boost score:
//     - Email has a phone number  → +10 (serious buyers share contact info)
//     - Email mentions a company  → +8  (B2B lead = higher value)
//     - Email asks a question     → +5  (engaged, wants a response)
//     - Short focused email       → +5  (not spam)
//   Final score is capped at 100.
//
// HOW NAME/EMAIL EXTRACTION WORKS:
//   We use regex patterns to find:
//     - Email addresses (standard RFC 5322 pattern)
//     - Names from common intro phrases ("My name is X", "I am X", "This is X")
//   If no name found in body, we fall back to the sender's display name.
//
// USAGE:
//   import { parseEmailForLead } from "@/lib/ai/parser";
//   const result = await parseEmailForLead(emailText, senderEmail, senderName);

// ─── Types ────────────────────────────────────────────────────────────────────

export type LeadCategory = "HOT" | "WARM" | "COLD";

export interface LeadParseResult {
  isLead: boolean;           // true if email looks like a sales inquiry
  category: LeadCategory;    // HOT | WARM | COLD
  aiScore: number;           // 0-100
  extractedName: string;     // best guess at sender's name
  extractedEmail: string;    // best guess at sender's email
  matchedKeywords: string[]; // which keywords triggered the classification
  reasoning: string;         // human-readable explanation of why this score was given
  signals: {                 // detailed breakdown of what boosted the score
    hasPhone: boolean;
    hasCompany: boolean;
    hasQuestion: boolean;
    isFocused: boolean;
    hotKeywordCount: number;
    warmKeywordCount: number;
  };
}

// ─── Keyword Dictionaries ─────────────────────────────────────────────────────
//
// HOT keywords = strong buying intent
// The person is ready to purchase, needs pricing, or has an urgent requirement.
// Each HOT keyword match adds +15 to the score.

const HOT_KEYWORDS: string[] = [
  // Urgency signals
  "urgent",
  "urgently",
  "immediately",
  "asap",
  "as soon as possible",
  "right away",
  "today",
  "by tomorrow",

  // Purchase intent
  "bulk order",
  "bulk purchase",
  "place an order",
  "want to order",
  "ready to buy",
  "ready to purchase",
  "want to buy",
  "looking to purchase",
  "confirm order",
  "finalize",
  "purchase order",
  "po number",

  // Pricing/quotation signals
  "quotation",
  "quote",
  "price list",
  "price needed",
  "send me the price",
  "best price",
  "final price",
  "how much does it cost",
  "what is the cost",
  "total cost",
  "invoice",
  "pro forma",

  // Decision signals
  "ready to proceed",
  "let's proceed",
  "move forward",
  "close the deal",
  "sign the contract",
  "agreement",
  "when can we start",
];

// WARM keywords = exploratory interest
// The person is curious but not yet committed to buying.
// Each WARM keyword match adds +8 to the score.

const WARM_KEYWORDS: string[] = [
  // Information gathering
  "information",
  "more details",
  "tell me more",
  "can you explain",
  "want to know",
  "would like to know",
  "curious about",
  "learning about",

  // Pricing exploration
  "price",
  "pricing",
  "cost",
  "rates",
  "how much",
  "budget",
  "affordable",
  "discount",
  "offer",

  // General inquiry
  "inquiry",
  "enquiry",
  "interested",
  "interest",
  "considering",
  "thinking about",
  "exploring",
  "evaluating",
  "comparing",

  // Product/service interest
  "demo",
  "trial",
  "sample",
  "catalogue",
  "catalog",
  "brochure",
  "presentation",
  "overview",
  "features",
  "specifications",
  "spec sheet",

  // Soft contact
  "follow up",
  "get back to me",
  "call me",
  "schedule a call",
  "meeting",
  "discussion",
  "conversation",
];

// NEGATIVE signals — emails with these are likely NOT leads
// These reduce isLead confidence significantly

const NON_LEAD_SIGNALS: string[] = [
  "unsubscribe",
  "out of office",
  "auto-reply",
  "automatic reply",
  "on vacation",
  "on leave",
  "do not reply",
  "noreply",
  "no-reply",
  "newsletter",
  "subscription",
  "spam",
  "promotion",
  "marketing email",
  "password reset",
  "verification code",
  "otp",
  "invoice attached",    // sent BY us, not incoming lead
  "payment receipt",
  "order confirmation",  // transactional — not a lead inquiry
];

// ─── Helper: Normalize text ───────────────────────────────────────────────────
//
// Convert text to lowercase and remove extra whitespace.
// This ensures keyword matching works regardless of how sender typed it.
// Example: "URGENT BULK ORDER!!!" → "urgent bulk order"

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s@.]/g, " ") // keep alphanumeric, spaces, @ and . for emails
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Helper: Extract email addresses ─────────────────────────────────────────
//
// Standard email regex pattern (RFC 5322 simplified).
// We extract ALL email addresses from the body and return the first non-system one.

function extractEmailFromText(text: string): string {
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex) || [];

  // Filter out system/noreply addresses
  const filtered = matches.filter(
    (email) =>
      !email.includes("noreply") &&
      !email.includes("no-reply") &&
      !email.includes("donotreply") &&
      !email.includes("mailer") &&
      !email.includes("postmaster")
  );

  return filtered[0] || "";
}

// ─── Helper: Extract name from email body ────────────────────────────────────
//
// We look for common intro patterns people use in business emails.
// Examples:
//   "My name is Ahmed Al-Farsi"  → "Ahmed Al-Farsi"
//   "I am John from XYZ Corp"    → "John"
//   "This is Sarah"              → "Sarah"
//   "Regards, Mohammed"          → "Mohammed"

function extractNameFromBody(text: string): string {
  const namePatterns: RegExp[] = [
    // "My name is <Name>"
    /my name is ([a-zA-Z][a-zA-Z\s\-']{1,40})/i,
    // "I am <Name>" or "I'm <Name>"
    /i(?:'m| am) ([a-zA-Z][a-zA-Z\s\-']{1,30})(?:\s+from|\s+at|\s+calling|\.|,|$)/i,
    // "This is <Name>"
    /this is ([a-zA-Z][a-zA-Z\s\-']{1,30})(?:\s+from|\s+at|\s+calling|\.|,|$)/i,
    // "Regards, <Name>" or "Thanks, <Name>" at end of email
    /(?:regards|thanks|sincerely|best|cheers|warm regards)[,\s]+([a-zA-Z][a-zA-Z\s\-']{1,40})/i,
    // "From: <Name>" in forwarded emails
    /^from:\s*([a-zA-Z][a-zA-Z\s\-']{1,40})/im,
  ];

  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      // Clean up the extracted name — remove trailing punctuation
      const name = match[1].trim().replace(/[,.\s]+$/, "");
      // Reject if it's too short or looks like a keyword
      if (name.length >= 2 && !/\d/.test(name)) {
        return name;
      }
    }
  }

  return "";
}

// ─── Helper: Check for phone number ──────────────────────────────────────────
//
// A phone number in the email body = high buying intent signal.
// Serious buyers share their contact number to get a callback quickly.
// We support international formats: +91, 00971, local 10-digit numbers etc.

function hasPhoneNumber(text: string): boolean {
  // Matches: +91-9876543210, (044) 1234567, 00971501234567, 9876543210
  const phoneRegex =
    /(?:\+?\d{1,3}[\s\-]?)?\(?\d{2,4}\)?[\s\-]?\d{3,4}[\s\-]?\d{3,4}/;
  return phoneRegex.test(text);
}

// ─── Helper: Check for company mention ───────────────────────────────────────
//
// Company mentions = B2B lead = typically higher deal value.
// We look for patterns like "from XYZ Company", "CEO of ABC Ltd" etc.

function hasCompanyMention(text: string): boolean {
  const companyPatterns = [
    /(?:from|at|with|representing|director of|ceo of|manager at|on behalf of)\s+[A-Z][a-zA-Z\s]{2,30}(?:ltd|llc|inc|corp|co|pvt|company|enterprises|group|solutions|services)/i,
    /[A-Z][a-zA-Z\s]{2,30}(?:ltd|llc|inc|corp|pvt|company|enterprises)\b/,
  ];
  return companyPatterns.some((pattern) => pattern.test(text));
}

// ─── Helper: Calculate final score ───────────────────────────────────────────
//
// HOW SCORING WORKS (detailed):
//
//   Step 1: Count keyword matches
//     - Each HOT keyword found → +15 points
//     - Each WARM keyword found → +8 points
//     (Multiple different keywords stack up, same keyword counted once)
//
//   Step 2: Add signal bonuses
//     - Has phone number  → +10 (serious buyer)
//     - Has company name  → +8  (B2B, higher value)
//     - Asks a question   → +5  (engaged, wants response)
//     - Email is focused  → +5  (under 300 words, not a wall of text)
//
//   Step 3: Cap at 100
//
// WHY THIS APPROACH:
//   Simple rule-based scoring is transparent and debuggable.
//   You can see exactly WHY a lead got a certain score (matchedKeywords + signals).
//   No black box — sales reps can understand and trust the score.

function calculateScore(
  hotMatches: string[],
  warmMatches: string[],
  signals: LeadParseResult["signals"]
): number {
  let score = 0;

  // Keyword contribution
  score += hotMatches.length * 15;   // HOT: +15 per keyword
  score += warmMatches.length * 8;   // WARM: +8 per keyword

  // Signal bonuses
  if (signals.hasPhone) score += 10;
  if (signals.hasCompany) score += 8;
  if (signals.hasQuestion) score += 5;
  if (signals.isFocused) score += 5;

  // Hard cap at 100
  return Math.min(100, score);
}

// ─── Helper: Determine category from score ────────────────────────────────────
//
// HOW CATEGORY MAPPING WORKS:
//   Score 80-100 → HOT  (strong buying intent, act immediately)
//   Score 40-79  → WARM (exploratory interest, nurture this lead)
//   Score 0-39   → COLD (low intent, add to drip campaign)

function getCategory(score: number): LeadCategory {
  if (score >= 80) return "HOT";
  if (score >= 40) return "WARM";
  return "COLD";
}

// ─── Helper: Build reasoning string ──────────────────────────────────────────
//
// Creates a human-readable explanation of why this score was given.
// Shown to sales reps on the lead detail page so they understand the AI's logic.

function buildReasoning(
  category: LeadCategory,
  score: number,
  hotMatches: string[],
  warmMatches: string[],
  signals: LeadParseResult["signals"]
): string {
  const parts: string[] = [];

  // Category intro
  if (category === "HOT") {
    parts.push(`🔥 HOT Lead (Score: ${score}/100) — Strong buying intent detected.`);
  } else if (category === "WARM") {
    parts.push(`🌤 WARM Lead (Score: ${score}/100) — Exploratory interest detected.`);
  } else {
    parts.push(`❄️ COLD Lead (Score: ${score}/100) — Low or unclear intent.`);
  }

  // Keyword explanation
  if (hotMatches.length > 0) {
    parts.push(`Found ${hotMatches.length} urgent signal(s): "${hotMatches.join('", "')}".`);
  }
  if (warmMatches.length > 0) {
    parts.push(`Found ${warmMatches.length} interest signal(s): "${warmMatches.join('", "')}".`);
  }

  // Signal explanation
  const signalParts: string[] = [];
  if (signals.hasPhone) signalParts.push("shared phone number (+10)");
  if (signals.hasCompany) signalParts.push("mentioned company (+8)");
  if (signals.hasQuestion) signalParts.push("asked a question (+5)");
  if (signals.isFocused) signalParts.push("focused email (+5)");

  if (signalParts.length > 0) {
    parts.push(`Bonus signals: ${signalParts.join(", ")}.`);
  }

  // Actionable suggestion
  if (category === "HOT") {
    parts.push("Action: Call or email back within 1 hour.");
  } else if (category === "WARM") {
    parts.push("Action: Send detailed information within 24 hours.");
  } else {
    parts.push("Action: Add to drip campaign. Follow up in 7 days.");
  }

  return parts.join(" ");
}

// ─── Main Export: parseEmailForLead ──────────────────────────────────────────
//
// This is the function you call from your email processing pipeline.
//
// @param emailBody    Raw email text (plain text, HTML stripped)
// @param senderEmail  Email address of the sender (from IMAP/Gmail API)
// @param senderName   Display name of the sender (optional, used as fallback)
//
// @returns LeadParseResult — structured object with all analysis data

export async function parseEmailForLead(
  emailBody: string,
  senderEmail: string = "",
  senderName: string = ""
): Promise<LeadParseResult> {

  // ── Step 1: Normalize input ────────────────────────────────────────────────
  const normalized = normalizeText(emailBody);
  const wordCount = normalized.split(" ").length;

  // ── Step 2: Check for non-lead signals ────────────────────────────────────
  //
  // If the email matches any non-lead pattern (auto-reply, newsletter etc.)
  // we return immediately with isLead: false and score 0.
  // No point in analyzing spam or system emails.

  const isNonLead = NON_LEAD_SIGNALS.some((signal) =>
    normalized.includes(signal.toLowerCase())
  );

  if (isNonLead) {
    return {
      isLead: false,
      category: "COLD",
      aiScore: 0,
      extractedName: senderName,
      extractedEmail: senderEmail,
      matchedKeywords: [],
      reasoning: "❌ Not a lead — auto-reply, newsletter, or system email detected.",
      signals: {
        hasPhone: false,
        hasCompany: false,
        hasQuestion: false,
        isFocused: false,
        hotKeywordCount: 0,
        warmKeywordCount: 0,
      },
    };
  }

  // ── Step 3: Keyword matching ───────────────────────────────────────────────
  //
  // We check every HOT and WARM keyword against the normalized email text.
  // We use Set to avoid counting the same keyword twice
  // (in case sender wrote "urgent" multiple times).

  const hotMatches = Array.from(
    new Set(
      HOT_KEYWORDS.filter((kw) => normalized.includes(kw.toLowerCase()))
    )
  );

  const warmMatches = Array.from(
    new Set(
      WARM_KEYWORDS.filter((kw) => normalized.includes(kw.toLowerCase()))
    )
  );

  // ── Step 4: Detect additional signals ────────────────────────────────────

  const signals: LeadParseResult["signals"] = {
    hasPhone: hasPhoneNumber(emailBody),           // check original (not normalized) for phone patterns
    hasCompany: hasCompanyMention(emailBody),       // check original for proper casing
    hasQuestion: emailBody.includes("?"),           // simple question mark check
    isFocused: wordCount < 300,                     // focused emails are shorter
    hotKeywordCount: hotMatches.length,
    warmKeywordCount: warmMatches.length,
  };

  // ── Step 5: Calculate score ───────────────────────────────────────────────

  const aiScore = calculateScore(hotMatches, warmMatches, signals);

  // ── Step 6: Determine if this is a lead ───────────────────────────────────
  //
  // An email is a lead if:
  //   - Score is at least 8 (at least one warm keyword matched), OR
  //   - It has a phone number + some inquiry content
  //
  // Very low scores (< 8) = no keyword matched at all = probably not a lead.

  const isLead = aiScore >= 8 || (signals.hasPhone && aiScore > 0);

  // ── Step 7: Determine category ────────────────────────────────────────────

  const category = isLead ? getCategory(aiScore) : "COLD";

  // ── Step 8: Extract contact info ──────────────────────────────────────────

  // Try to find name in body first, fall back to sender display name
  const extractedName =
    extractNameFromBody(emailBody) ||
    senderName ||
    "";

  // Try to find email in body, fall back to sender email from IMAP/API
  const extractedEmail =
    extractEmailFromText(emailBody) ||
    senderEmail ||
    "";

  // ── Step 9: Build reasoning ───────────────────────────────────────────────

  const reasoning = buildReasoning(
    category,
    aiScore,
    hotMatches,
    warmMatches,
    signals
  );

  // ── Step 10: Return structured result ─────────────────────────────────────

  return {
    isLead,
    category,
    aiScore,
    extractedName,
    extractedEmail,
    matchedKeywords: [...hotMatches, ...warmMatches],
    reasoning,
    signals,
  };
}

// ─── Batch processor ──────────────────────────────────────────────────────────
//
// parseEmailBatch
//
// Process multiple emails at once — used by the background sync job.
// Returns only emails that ARE leads (isLead: true), sorted by score descending.
// HOT leads appear first so sales reps see the most urgent ones immediately.
//
// @param emails  Array of { body, senderEmail, senderName } objects
// @returns       Sorted array of LeadParseResult (leads only)

export async function parseEmailBatch(
  emails: Array<{
    body: string;
    senderEmail?: string;
    senderName?: string;
  }>
): Promise<Array<LeadParseResult & { originalIndex: number }>> {

  // Process all emails in parallel for speed
  const results = await Promise.all(
    emails.map(async (email, index) => {
      const result = await parseEmailForLead(
        email.body,
        email.senderEmail || "",
        email.senderName || ""
      );
      return { ...result, originalIndex: index };
    })
  );

  // Filter to leads only, then sort by score (highest first)
  return results
    .filter((r) => r.isLead)
    .sort((a, b) => b.aiScore - a.aiScore);
}

// ─── Quick classifier (sync, no async needed) ─────────────────────────────────
//
// classifyEmailQuick
//
// Lightweight synchronous version — no name/email extraction.
// Use this when you just need HOT/WARM/COLD quickly (e.g., for inbox coloring).
//
// @param emailBody  Raw email text
// @returns          { category, aiScore }

export function classifyEmailQuick(emailBody: string): {
  category: LeadCategory;
  aiScore: number;
} {
  const normalized = normalizeText(emailBody);

  const hotCount = HOT_KEYWORDS.filter((kw) =>
    normalized.includes(kw)
  ).length;

  const warmCount = WARM_KEYWORDS.filter((kw) =>
    normalized.includes(kw)
  ).length;

  const score = Math.min(100, hotCount * 15 + warmCount * 8);
  const category = getCategory(score);

  return { category, aiScore: score };
}
export function classifyLead(text: string) {
  const t = text.toLowerCase();

  const hotKeywords = ["urgent", "bulk", "order", "quotation", "immediately", "price needed"];
  const warmKeywords = ["price", "details", "information", "inquiry"];

  let category = "COLD";
  let aiScore = 20;

  if (hotKeywords.some(k => t.includes(k))) {
    category = "HOT";
    aiScore = 90;
  } else if (warmKeywords.some(k => t.includes(k))) {
    category = "WARM";
    aiScore = 60;
  }

  return { category, aiScore };
}