import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { verifyIdToken } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

const FAIR_VIEW_THRESHOLD_SECONDS = 600; // 10 minutes
const FAIR_VIEW_THRESHOLD_PERCENT = 0.15; // 15% of total duration
const SESSION_WINDOW_MS = 3 * 60 * 60 * 1000; // 3-hour session window

export async function POST(req) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const idToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;
    if (!idToken) {
      return NextResponse.json({ error: "Missing auth token" }, { status: 401 });
    }

    let decoded;
    try {
      decoded = await verifyIdToken(idToken);
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }
    const uid = decoded.uid;

    const {
      passId,
      movieId,
      currentTime,
      duration,
      sessionStartedAt,
    } = await req.json();

    if (!passId || !movieId) {
      return NextResponse.json(
        { error: "passId and movieId are required" },
        { status: 400 }
      );
    }

    if (
      typeof currentTime !== "number" ||
      currentTime < 0 ||
      Number.isNaN(currentTime)
    ) {
      return NextResponse.json(
        { error: "currentTime must be a non-negative number" },
        { status: 400 }
      );
    }

    let adminDb;
    try {
      adminDb = getAdminDb();
    } catch {
      return NextResponse.json(
        { error: "Server database is not configured" },
        { status: 503 }
      );
    }

    const passRef = adminDb.collection("watchPasses").doc(passId);
    const passSnap = await passRef.get();
    if (!passSnap.exists) {
      return NextResponse.json({ error: "Pass not found" }, { status: 404 });
    }

    const pass = passSnap.data();
    if (pass.userId !== uid) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const serverNow = Date.now();
    const expiresAt = pass.expiresAt?.toMillis
      ? pass.expiresAt.toMillis()
      : pass.expiresAt instanceof Date
      ? pass.expiresAt.getTime()
      : pass.expiresAt;

    if (pass.status !== "active" || (expiresAt && expiresAt <= serverNow)) {
      return NextResponse.json(
        { error: "Ticket9 pass expired", expired: true },
        { status: 403 }
      );
    }

    // Build watchedSessions update
    const watchedSessions = { ...(pass.watchedSessions || {}) };
    const session = { ...(watchedSessions[movieId] || {}) };
    const startedAt = sessionStartedAt || serverNow;
    const withinSessionWindow =
      serverNow - (session.sessionStartedAt || startedAt) < SESSION_WINDOW_MS;

    let viewDeducted = session.viewDeducted || false;

    // Fair View Deduction: only deduct once per session when user crosses
    // 10 minutes OR 15% of total duration, within a 3-hour session window
    const safeDuration = typeof duration === "number" && duration > 0 ? duration : 0;
    const pct = safeDuration > 0 ? currentTime / safeDuration : 0;
    const shouldDeduct =
      !viewDeducted &&
      withinSessionWindow &&
      (currentTime >= FAIR_VIEW_THRESHOLD_SECONDS ||
        pct >= FAIR_VIEW_THRESHOLD_PERCENT);

    if (shouldDeduct) {
      if ((pass.viewsRemaining ?? 0) > 0) {
        await passRef.update({
          viewsRemaining: pass.viewsRemaining - 1,
        });
        viewDeducted = true;
      }
    }

    watchedSessions[movieId] = {
      sessionStartedAt: session.sessionStartedAt || startedAt,
      viewDeducted,
      lastWatchedTime: Math.max(session.lastWatchedTime || 0, currentTime),
    };

    await passRef.update({ watchedSessions });

    return NextResponse.json({
      ok: true,
      viewDeducted,
      lastWatchedTime: watchedSessions[movieId].lastWatchedTime,
    });
  } catch (err) {
    console.error("/api/consume-view error:", err.message);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
