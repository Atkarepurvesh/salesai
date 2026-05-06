import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import { getLeadById, updateLead, deleteLead } from "@/lib/services/leadService";

// ═══════════════════════════════════
// GET → /api/leads/[id]
// ═══════════════════════════════════
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const lead = await getLeadById(
      params.id,
      auth.user!.userId,
      auth.user!.role
    );

    if (!lead) {
      return NextResponse.json(
        { success: false, error: "Lead nahi mila" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, lead });
  } catch (error) {
    console.error("Get lead error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// PATCH → /api/leads/[id]
// ═══════════════════════════════════
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const body = await request.json();

    const lead = await updateLead(
      params.id,
      body,
      auth.user!.userId,
      auth.user!.role
    );

    if (!lead) {
      return NextResponse.json(
        { success: false, error: "Lead nahi mila ya permission nahi hai" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Lead update ho gaya!",
      lead,
    });
  } catch (error) {
    console.error("Update lead error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// DELETE → /api/leads/[id]
// ═══════════════════════════════════
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const deleted = await deleteLead(
      params.id,
      auth.user!.userId,
      auth.user!.role
    );

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Lead nahi mila ya permission nahi hai" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Lead delete ho gaya!",
    });
  } catch (error) {
    console.error("Delete lead error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}