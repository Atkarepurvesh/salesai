import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import { createLead, getLeads, getLeadStats } from "@/lib/services/leadService";
import { LeadStatus, LeadSource, Priority } from "@prisma/client";

// ═══════════════════════════════════
// GET → /api/leads
// ═══════════════════════════════════
export async function GET(request: NextRequest) {
  try {
    // ── Auth Check ──────────────────
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    // ── Stats mode ──────────────────
    if (searchParams.get("mode") === "stats") {
      const stats = await getLeadStats(
        auth.user!.userId,
        auth.user!.role
      );
      return NextResponse.json({ success: true, stats });
    }

    // ── Filters ─────────────────────
    const filters = {
      status: searchParams.get("status") as LeadStatus | undefined,
      priority: searchParams.get("priority") as Priority | undefined,
      source: searchParams.get("source") as LeadSource | undefined,
      assignedToId: searchParams.get("assignedToId") || undefined,
      search: searchParams.get("search") || undefined,
      page: Number(searchParams.get("page")) || 1,
      limit: Number(searchParams.get("limit")) || 10,
    };

    const result = await getLeads(
      filters,
      auth.user!.userId,
      auth.user!.role
    );

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get leads error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// POST → /api/leads
// ═══════════════════════════════════
export async function POST(request: NextRequest) {
  try {
    // ── Auth Check ──────────────────
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { name, email, phone, company, source, status, priority, value, notes, assignedToId } = body;

    // ── Validation ──────────────────
    if (!name || name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: "Lead ka naam daalo — kam se kam 2 characters" },
        { status: 400 }
      );
    }

    // ── Email Format Check ──────────
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { success: false, error: "Valid email daalo" },
          { status: 400 }
        );
      }
    }

    // ── Create Lead ─────────────────
    const lead = await createLead(
      {
        name: name.trim(),
        email: email?.toLowerCase().trim(),
        phone: phone?.trim(),
        company: company?.trim(),
        source: source || "MANUAL",
        status: status || "NEW",
        priority: priority || "MEDIUM",
        value: value ? Number(value) : undefined,
        notes: notes?.trim(),
        assignedToId,
      },
      auth.user!.userId
    );

    return NextResponse.json(
      {
        success: true,
        message: "Lead successfully bana gaya!",
        lead,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create lead error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}