import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import {
  createActivity,
  getActivitiesByUser,
  getUpcomingActivities,
} from "@/lib/services/activityService";

// ═══════════════════════════════════
// GET → /api/activities
// ═══════════════════════════════════
export async function GET(request: NextRequest) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    // Upcoming mode
    if (searchParams.get("mode") === "upcoming") {
      const activities = await getUpcomingActivities(
        auth.user!.userId,
        auth.user!.role
      );
      return NextResponse.json({ success: true, activities });
    }

    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 10;

    const result = await getActivitiesByUser(
      auth.user!.userId,
      auth.user!.role,
      page,
      limit
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Get activities error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// POST → /api/activities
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
    const { type, title, description, dueDate, leadId } = body;

    // ── Validation ──────────────────
    if (!type || !title || !leadId) {
      return NextResponse.json(
        { success: false, error: "Type, title aur leadId required hain" },
        { status: 400 }
      );
    }

    const activity = await createActivity(
      { type, title, description, dueDate, leadId },
      auth.user!.userId
    );

    return NextResponse.json(
      {
        success: true,
        message: "Activity bana di gayi!",
        activity,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create activity error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}