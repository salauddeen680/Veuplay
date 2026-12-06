"use client";

import { useState, useEffect, useRef } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  doc,
  updateDoc,
  increment,
  serverTimestamp,
  writeBatch,
  getDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { onSnapshot } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle, Copy, Clock, Inbox, Loader2 } from "lucide-react";
import { showToast } from "@/lib/showToast";

export default function AdminOrdersTab() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const previousCountRef = useRef(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }
    const q = query(
      collection(db, "orders"),
      where("status", "==", "pending"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const nextOrders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (previousCountRef.current !== null && snap.size > previousCountRef.current) {
          try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            const context = new AudioContext();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.frequency.value = 740;
            oscillator.type = "sine";
            gain.gain.setValueAtTime(0.08, context.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.18);
            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.start();
            oscillator.stop(context.currentTime + 0.18);
          } catch {}
        }
        previousCountRef.current = snap.size;
        setOrders(nextOrders);
        setLoading(false);
      },
      (err) => {
        console.warn("AdminOrdersTab error:", err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const copyUtr = (utr) => {
    navigator.clipboard.writeText(utr);
    showToast({ title: "UTR copied" });
  };

  const handleApprove = async (order) => {
    if (!db) return;
    setBusyId(order.id);
    try {
      const batch = writeBatch(db);

      // Mark order approved
      batch.update(doc(db, "orders", order.id), {
        status: "approved",
        updatedAt: serverTimestamp(),
      });

      // Create watch pass
      const isCombo = order.planType === "combo";
      const passRef = doc(collection(db, "watchPasses"));
      batch.set(passRef, {
        userId: order.userId,
        userEmail: order.userEmail,
        orderId: order.id,
        planType: order.planType,
        allowedMovieId: isCombo ? "any" : order.movieId,
        movieTitle: order.movieTitle,
        viewsTotal: isCombo ? 2 : 1,
        viewsRemaining: isCombo ? 2 : 1,
        watchedSessions: {},
        status: "active",
        createdAt: serverTimestamp(),
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      });

      await batch.commit();
      showToast({ title: "Approved", description: "Ticket9 pass created." });
    } catch (err) {
      showToast({ title: "Approve failed", description: err.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (order) => {
    if (!db) return;
    setBusyId(order.id);
    try {
      await updateDoc(doc(db, "orders", order.id), {
        status: "rejected",
        rejectReason: rejectReason.trim() || "Payment could not be verified",
        updatedAt: serverTimestamp(),
      });
      setRejectingId(null);
      setRejectReason("");
      showToast({ title: "Rejected", description: "Order marked as rejected." });
    } catch (err) {
      showToast({ title: "Reject failed", description: err.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-[#E50914]" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#12121c] p-12 text-center">
        <Inbox className="h-10 w-10 text-zinc-600 mx-auto mb-3" />
        <p className="text-zinc-400">No pending payments. All caught up!</p>
      </div>
    );
  }

  const relTime = (ts) => {
    if (!ts) return "—";
    const ms = ts.toMillis ? ts.toMillis() : ts;
    const diff = Date.now() - ms;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className="space-y-3">
      {orders.map((o) => (
        <div key={o.id} className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h3 className="font-semibold text-white">{o.movieTitle}</h3>
              <p className="text-xs text-zinc-400 break-all">{o.userEmail}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-bold px-2 py-0.5">
                  ₹{o.amount} {o.planType === "combo" ? "Combo" : "Single"}
                </span>
                <button
                  onClick={() => copyUtr(o.utr)}
                  className="flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 font-mono text-zinc-200 hover:bg-white/10"
                  title="Click to copy UTR"
                >
                  UTR: {o.utr} <Copy className="h-3 w-3" />
                </button>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {relTime(o.createdAt)}</span>
              </div>
            </div>

            <div className="flex gap-2 shrink-0">
              <Button
                onClick={() => handleApprove(o)}
                disabled={busyId === o.id}
                className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs rounded-lg"
              >
                {busyId === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                Approve
              </Button>
              <Button
                onClick={() => setRejectingId(rejectingId === o.id ? null : o.id)}
                variant="outline"
                className="border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs rounded-lg"
              >
                <XCircle className="h-4 w-4 mr-1" /> Reject
              </Button>
            </div>
          </div>

          {rejectingId === o.id && (
            <div className="flex gap-2 pt-1">
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Reason (optional) — e.g. UTR not found in bank statement"
                className="bg-white/5 border-white/10 text-white text-sm rounded-lg"
              />
              <Button onClick={() => handleReject(o)} disabled={busyId === o.id} className="bg-red-500 hover:bg-red-600 text-white text-xs rounded-lg shrink-0">
                Confirm Reject
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
