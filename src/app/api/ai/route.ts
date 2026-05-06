import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import { prisma } from "@/lib/prisma";
import {
  scoreLeadWithAI,
  generateEmailWithAI,
  suggestNextAction,
} from "@/lib/services/aiService";

// ═══════════════════════════════════
// POST → /api/ai
// ═══════════════════════════════════
export async function POST(request: NextRequest) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, leadId, purpose, tone } = body;

    if (!action) {
      return NextResponse.json(
        { success: false, error: "Action required hai" },
        { status: 400 }
      );
    }

    // ── Score Lead ──────────────────
    if (action === "score") {
      if (!leadId) {
        return NextResponse.json(
          { success: false, error: "leadId required hai" },
          { status: 400 }
        );
      }

      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
      });

      if (!lead) {
        return NextResponse.json(
          { success: false, error: "Lead nahi mila" },
          { status: 404 }
        );
      }

      const result = await scoreLeadWithAI({
        name: lead.name,
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        company: lead.company || undefined,
        source: lead.source,
        status: lead.status,
        value: lead.value || undefined,
        notes: lead.notes || undefined,
      });

      // Score database mein save karo
      await prisma.lead.update({
        where: { id: leadId },
        data: {
          aiScore: result.score,
          aiSummary: result.summary,
        },
      });

      return NextResponse.json({
        success: true,
        score: result.score,
        summary: result.summary,
      });
    }

    // ── Generate Email ──────────────
    if (action === "email") {
      if (!leadId || !purpose) {
        return NextResponse.json(
          { success: false, error: "leadId aur purpose required hain" },
          { status: 400 }
        );
      }

      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
      });

      const sender = await prisma.user.findUnique({
        where: { id: auth.user!.userId },
        select: { name: true },
      });

      if (!lead) {
        return NextResponse.json(
          { success: false, error: "Lead nahi mila" },
          { status: 404 }
        );
      }

      const result = await generateEmailWithAI({
        leadName: lead.name,
        leadCompany: lead.company || undefined,
        purpose,
        senderName: sender?.name || "Sales Team",
        tone: tone || "professional",
      });

      return NextResponse.json({
        success: true,
        subject: result.subject,
        body: result.body,
      });
    }

    // ── Suggest Next Action ─────────
    if (action === "suggest") {
      if (!leadId) {
        return NextResponse.json(
          { success: false, error: "leadId required hai" },
          { status: 400 }
        );
      }

      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        include: {
          activities: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });

      if (!lead) {
        return NextResponse.json(
          { success: false, error: "Lead nahi mila" },
          { status: 404 }
        );
      }

      const lastActivity = lead.activities[0];
      const daysSince = lastActivity
        ? Math.floor(
            (Date.now() - lastActivity.createdAt.getTime()) /
              (1000 * 60 * 60 * 24)
          )
        : 0;

      const suggestion = await suggestNextAction({
        name: lead.name,
        status: lead.status,
        lastActivity: lastActivity?.title,
        daysSinceContact: daysSince,
      });

      return NextResponse.json({
        success: true,
        suggestion,
      });
    }

    return NextResponse.json(
      { success: false, error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("AI API error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}