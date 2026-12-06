import "server-only";
import { NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

const denied = (status = 401) =>
  NextResponse.json({ isAdmin: false }, { status });

export async function GET(req) {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!idToken) return denied();

  try {
    const decodedToken = await verifyIdToken(idToken);
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const signedInEmail = decodedToken.email?.trim().toLowerCase();
    return NextResponse.json({
      isAdmin: Boolean(configuredAdminEmail && signedInEmail && signedInEmail === configuredAdminEmail),
    });
  } catch {
    return denied();
  }
}
