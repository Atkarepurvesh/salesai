import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import {
  completeActivity,
  deleteActivity,
} from "@/lib/services/activityService";

// ═══════════════════════════════════
// PATCH → /api/activities/[id]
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

    const activity = await completeActivity(
      params.id,
      auth.user!.userId,
      auth.user!.role
    );

    if (!activity) {
      return NextResponse.json(
        { success: false, error: "Activity nahi mili ya permission nahi" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Activity complete ho gayi!",
      activity,
    });
  } catch (error) {
    console.error("Complete activity error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// DELETE → /api/activities/[id]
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

    const deleted = await deleteActivity(
      params.id,
      auth.user!.userId,
      auth.user!.role
    );

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Activity nahi mili ya permission nahi" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Activity delete ho gayi!",
    });
  } catch (error) {
    console.error("Delete activity error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}