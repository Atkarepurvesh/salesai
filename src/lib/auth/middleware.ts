import { NextRequest, NextResponse } from "next/server";
import { verifyToken, JWTPayload } from "./jwt";

// ═══════════════════════════════════
// REQUEST SE TOKEN NIKALO
// ═══════════════════════════════════
export function getTokenFromRequest(request: NextRequest): string | null {
  // Header se check karo
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7);
  }

  // Cookie se check karo
  const tokenCookie = request.cookies.get("token");
  if (tokenCookie) {
    return tokenCookie.value;
  }

  return null;
}

// ═══════════════════════════════════
// AUTH CHECK KARO
// ═══════════════════════════════════
export function authenticate(request: NextRequest): {
  success: boolean;
  user?: JWTPayload;
  error?: string;
} {
  const token = getTokenFromRequest(request);

  if (!token) {
    return {
      success: false,
      error: "Token nahi mila — please login karo",
    };
  }

  const decoded = verifyToken(token);

  if (!decoded) {
    return {
      success: false,
      error: "Token invalid ya expire ho gaya — please login karo",
    };
  }

  return {
    success: true,
    user: decoded,
  };
}

// ═══════════════════════════════════
// ROLE CHECK KARO
// ═══════════════════════════════════
export function authorizeRole(
  user: JWTPayload,
  allowedRoles: string[]
): boolean {
  return allowedRoles.includes(user.role);
}

// ═══════════════════════════════════
// UNAUTHORIZED RESPONSE
// ═══════════════════════════════════
export function unauthorizedResponse(message: string): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status: 401 }
  );
}

// ═══════════════════════════════════
// FORBIDDEN RESPONSE
// ═══════════════════════════════════
export function forbiddenResponse(message: string): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    { status: 403 }
  );
}