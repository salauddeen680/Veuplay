import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function POST(req) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!idToken) {
      return NextResponse.json({ error: "Missing auth token" }, { status: 401 });
    }

    let decoded;
    try {
      decoded = await verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
    }

    const { movieId, planType, utr } = await req.json();
    if (!movieId || !["single", "combo"].includes(planType) || !/^\d{12}$/.test(utr || "")) {
      return NextResponse.json({ error: "Movie, plan, and a 12-digit UTR are required." }, { status: 400 });
    }

    let db;
    try {
      db = getAdminDb();
    } catch {
      return NextResponse.json({ error: "Server database is not configured" }, { status: 503 });
    }

    const movieSnap = await db.collection("movies").doc(movieId).get();
    if (!movieSnap.exists || movieSnap.data().status !== "active") {
      return NextResponse.json({ error: "Movie is not available" }, { status: 404 });
    }

    const movie = movieSnap.data();
    const amount = planType === "combo" ? Number(movie.comboPrice ?? 15) : Number(movie.singlePrice ?? 9);
    const now = Timestamp.now();
    const orderRef = db.collection("orders").doc();

    await db.runTransaction(async (transaction) => {
      const duplicateSnap = await transaction.get(
        db.collection("orders").where("utr", "==", utr).limit(1)
      );
      if (!duplicateSnap.empty) {
        const duplicateError = new Error("This UTR number has already been used.");
        duplicateError.code = "duplicate-utr";
        throw duplicateError;
      }

      transaction.create(orderRef, {
        userId: decoded.uid,
        userEmail: decoded.email || "",
        movieId,
        movieTitle: movie.title || "Movie",
        planType,
        amount,
        utr,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      });
    }).catch((error) => {
      if (error?.code === "duplicate-utr") {
        throw error;
      }
      throw error;
    });

    return NextResponse.json({ orderId: orderRef.id, status: "pending" }, { status: 201 });
  } catch (error) {
    if (error?.code === "duplicate-utr") {
      return NextResponse.json({ error: "This UTR number has already been used." }, { status: 409 });
    }
    console.error("/api/orders error:", error?.message);
    return NextResponse.json({ error: "Could not submit order" }, { status: 500 });
  }
}
