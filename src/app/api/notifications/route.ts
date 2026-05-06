import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import { prisma } from "@/lib/prisma";

// ═══════════════════════════════════
// GET → /api/notifications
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

    const notifications = await prisma.notification.findMany({
      where: { userId: auth.user!.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const unreadCount = await prisma.notification.count({
      where: {
        userId: auth.user!.userId,
        isRead: false,
      },
    });

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// PATCH → /api/notifications (all read)
// ═══════════════════════════════════
export async function PATCH(request: NextRequest) {
  try {
    const auth = authenticate(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    await prisma.notification.updateMany({
      where: {
        userId: auth.user!.userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    return NextResponse.json({
      success: true,
      message: "Saari notifications read mark ho gayin!",
    });
  } catch (error) {
    console.error("Mark all read error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}