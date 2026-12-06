import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { verifyIdToken } from "@/lib/firebaseAdmin";
import { presignGetUrl, isProviderConfigured } from "@/lib/storagePresigner";

export const runtime = "nodejs";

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
    } catch (err) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }
    const uid = decoded.uid;

    const { movieId } = await req.json();
    if (!movieId) {
      return NextResponse.json({ error: "movieId is required" }, { status: 400 });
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

    const serverNow = Date.now();

    // Load movie first
    const movieSnap = await adminDb.collection("movies").doc(movieId).get();
    if (!movieSnap.exists) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }
    const movie = movieSnap.data();

    // Validate user's watchPasses
    const passesSnap = await adminDb
      .collection("watchPasses")
      .where("userId", "==", uid)
      .get();

    const nowMillis = serverNow;
    const validPass = passesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .find((p) => {
        if (p.status !== "active") return false;
        const exp = p.expiresAt?.toMillis
          ? p.expiresAt.toMillis()
          : p.expiresAt instanceof Date
          ? p.expiresAt.getTime()
          : p.expiresAt;
        if (!exp || exp <= nowMillis) return false;
        if ((p.viewsRemaining ?? 0) <= 0) return false;
        if (p.allowedMovieId !== movieId && p.allowedMovieId !== "any")
          return false;
        return true;
      });

    if (!validPass) {
      return NextResponse.json(
        { error: "No active Ticket9 pass for this movie" },
        { status: 403 }
      );
    }

    const provider = movie.storageProvider || "direct";
    const videoKey = movie.videoKey;
    if (!videoKey) {
      return NextResponse.json(
        { error: "Movie has no video source configured" },
        { status: 500 }
      );
    }

    let streamUrl;
    try {
      if (!isProviderConfigured(provider)) {
        return NextResponse.json(
          {
            error:
              "Storage provider not configured. Add R2/B2 keys to your environment.",
          },
          { status: 503 }
        );
      }
      streamUrl = await presignGetUrl(provider, videoKey, 2 * 60 * 60);
    } catch (err) {
      console.error("Presign error:", err.message);
      return NextResponse.json(
        { error: "Failed to generate stream URL" },
        { status: 500 }
      );
    }

    const watchedSession = validPass.watchedSessions?.[movieId] || {};
    const expiresAt = validPass.expiresAt?.toMillis
      ? validPass.expiresAt.toMillis()
      : validPass.expiresAt instanceof Date
      ? validPass.expiresAt.getTime()
      : validPass.expiresAt;

    return NextResponse.json({
      streamUrl,
      passId: validPass.id,
      expiresAt,
      lastWatchedTime: watchedSession.lastWatchedTime || 0,
      subtitleUrl: movie.subtitleUrl || null,
      viewsRemaining: validPass.viewsRemaining,
    });
  } catch (err) {
    console.error("/api/stream error:", err.message);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
