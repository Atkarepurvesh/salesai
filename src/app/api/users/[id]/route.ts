import { NextRequest, NextResponse } from "next/server";
import { authenticate, forbiddenResponse } from "@/lib/auth/middleware";
import { prisma } from "@/lib/prisma";

// ═══════════════════════════════════
// PATCH → /api/users/[id]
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

    if (auth.user!.role !== "ADMIN") {
      return forbiddenResponse("Sirf Admin update kar sakta hai");
    }

    const body = await request.json();
    const { isActive, role, name } = body;

    // Apne aap ko deactivate mat karo
    if (params.id === auth.user!.userId && isActive === false) {
      return NextResponse.json(
        { success: false, error: "Apna account deactivate nahi kar sakte" },
        { status: 400 }
      );
    }

    const user = await prisma.user.update({
      where: { id: params.id },
      data: {
        ...(isActive !== undefined && { isActive }),
        ...(role && { role }),
        ...(name && { name }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "User update ho gaya!",
      user,
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════
// DELETE → /api/users/[id]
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

    if (auth.user!.role !== "ADMIN") {
      return forbiddenResponse("Sirf Admin delete kar sakta hai");
    }

    if (params.id === auth.user!.userId) {
      return NextResponse.json(
        { success: false, error: "Apna account delete nahi kar sakte" },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: params.id } });

    return NextResponse.json({
      success: true,
      message: "User delete ho gaya!",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}