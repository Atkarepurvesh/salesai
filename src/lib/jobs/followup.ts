// src/lib/jobs/followup.ts
// Scheduled follow-ups process karta hai
// worker.ts se call hoti hai ya alag cron se

import prisma from "@/lib/prisma"
import { generateAIEmail } from "@/lib/ai/reply"
import { sendEmail, plainToHTML } from "@/lib/email/sender"

/**
 * Sab pending follow-ups check karo jo due ho gaye hain
 * Unhe email bhejo aur SENT mark karo
 */
export async function processFollowUps(): Promise<void> {
  const now = new Date()

  // Saare due follow-ups dhundho
  const dueFollowUps = await prisma.followUp.findMany({
    where: {
      status:      "pending",
      scheduledAt: { lte: now }, // scheduledAt <= abhi
    },
    include: {
      lead: true, // lead ka data bhi chahiye
    },
  })

  console.log(`[followup] ${dueFollowUps.length} due follow-ups found`)
  if (dueFollowUps.length === 0) return

  for (const followUp of dueFollowUps) {
    try {
      const lead = followUp.lead

      // AI se follow-up email generate karo
      const { subject, body } = await generateAIEmail({
        ...lead,
        // Follow-up tone thodi alag hoti hai
        notes: `FOLLOW-UP EMAIL. Previous contact: ${lead.lastContactedAt?.toDateString() || "unknown"}. ${lead.notes || ""}`,
      })

      const followUpSubject = subject.startsWith("Re:") ? subject : `Following up — ${subject}`

      // Email bhejo
      await sendEmail({
        to:   lead.email,
        subject: followUpSubject,
        html: plainToHTML(body),
      })

      // Follow-up SENT mark karo
      await prisma.followUp.update({
        where: { id: followUp.id },
        data:  { status: "sent" },
      })

      // Lead ka lastContactedAt update karo
      await prisma.lead.update({
        where: { id: lead.id },
        data:  { lastContactedAt: now },
      })

      // Email log karo
      await prisma.emailLog.create({
        data: {
          leadId:      lead.id,
          userId:      lead.userId,
          subject:     followUpSubject,
          body,
          aiGenerated: true,
        },
      })

      console.log(`[followup] Sent to ${lead.email} — ${lead.companyName}`)

      // Next follow-up schedule karo — 7 din baad (agar status replied nahi hai)
      if (lead.status !== "replied" && lead.status !== "closed_won") {
        const nextDate = new Date()
        nextDate.setDate(nextDate.getDate() + 7)

        await prisma.followUp.create({
          data: {
            leadId:      lead.id,
            scheduledAt: nextDate,
            status:      "pending",
            note:        "Auto-scheduled follow-up #2",
          },
        })
      }
    } catch (err) {
      console.error(`[followup] Error for lead ${followUp.lead.email}:`, err)

      // Failed mark karo taaki dobara na chale
      await prisma.followUp.update({
        where: { id: followUp.id },
        data:  { status: "skipped" },
      })
    }
  }
}