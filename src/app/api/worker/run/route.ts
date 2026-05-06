import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/lib/auth/middleware";
import { triggerWorker } from "@/lib/jobs/worker";

export async function POST(request: NextRequest) {
  const auth = authenticate(request);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: 401 }
    );
  }

  // Sirf ADMIN worker trigger kar sakta hai
  if (auth.user!.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: "Admin only" },
      { status: 403 }
    );
  }

  const result = await triggerWorker();
  return NextResponse.json({ success: true, result });
}