"use client";

import { useState, useEffect, useRef } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { usePaymentSettings } from "@/lib/hooks";
import { showToast } from "@/lib/showToast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Loader2, Copy, Download, ExternalLink, CheckCircle2, Clock, XCircle, MessageCircle } from "lucide-react";

export default function CheckoutModal({ open, onClose, movie, planType }) {
  const { user } = useAuth();
  const paymentSettings = usePaymentSettings();
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [orderStatus, setOrderStatus] = useState(null); // pending | approved | rejected
  const [rejectReason, setRejectReason] = useState("");
  const [approvedFlash, setApprovedFlash] = useState(false);
  const submittedRef = useRef(null);

  const amount = planType === "combo" ? movie?.comboPrice ?? 15 : movie?.singlePrice ?? 9;
  const planLabel = planType === "combo" ? "Combo Saver — 2 Views" : "Single Watch — 1 View";
  const whatsappNumber = (paymentSettings.supportWhatsApp || "").replace(/\D/g, "");
  const whatsappMessage = [
    "Brand: VeuPlay Ticket9",
    `Movie: ${movie?.title || ""}`,
    `Plan: ${planType === "combo" ? "₹15 Combo" : "₹9 Single"}`,
    `Amount: ₹${amount}`,
    `UTR: ${utr}`,
    `User Email: ${user?.email || ""}`,
  ].join("\n");
  const whatsappHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`
    : "";

  // Real-time listener on submitted order
  useEffect(() => {
    if (!orderId || !db) return;
    const unsub = onSnapshot(
      doc(db, "orders", orderId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setOrderStatus(data.status);
        if (data.status === "rejected") setRejectReason(data.rejectReason || "Payment could not be verified");
        if (data.status === "approved" && submittedRef.current !== "approved") {
          submittedRef.current = "approved";
          setApprovedFlash(true);
          setTimeout(() => setApprovedFlash(false), 1500);
        }
      },
      (err) => console.warn("Checkout order snapshot error:", err.message)
    );
    return () => unsub();
  }, [orderId]);

  const reset = () => {
    setUtr("");
    setError("");
    setSubmitting(false);
    setOrderId(null);
    setOrderStatus(null);
    setRejectReason("");
    submittedRef.current = null;
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(paymentSettings.upiId);
      setCopied(true);
      showToast({ title: "Copied!", description: "UPI ID copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const handleDownloadQr = () => {
    const url = paymentSettings.qrImageUrl || "/paytm-qr.png";
    const link = document.createElement("a");
    link.href = url;
    link.download = `veuplay-qr-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast({ title: "QR downloading", description: "Open your gallery and scan from Paytm/PhonePe" });
  };

  const handleOpenUpi = () => {
    const upiLink = `upi://pay?pa=${encodeURIComponent(paymentSettings.upiId)}&pn=${encodeURIComponent(
      paymentSettings.merchantName || "VeuPlay Ticket9"
    )}&am=${amount}&cu=INR`;
    window.location.href = upiLink;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const cleaned = utr.replace(/\D/g, "");
    if (cleaned.length !== 12) {
      setError("UTR must be exactly 12 digits.");
      return;
    }
    if (!isFirebaseConfigured || !db) {
      setError("Payment system is not configured. Please try again later.");
      return;
    }
    setSubmitting(true);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ movieId: movie.id, planType, utr: cleaned }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not submit order. Please try again.");
        return;
      }
      setOrderId(data.orderId);
      setOrderStatus("pending");
    } catch (err) {
      console.error("Checkout submit error:", err.message);
      setError(err.message || "Could not submit order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResubmit = () => reset();

  // ============ RENDER: Awaiting payment (form) ============
  if (!orderId || orderStatus === "pending") {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="bg-[#101018] border-white/10 text-white max-w-[95vw] sm:max-w-md rounded-2xl max-h-[90vh] overflow-y-auto">
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <p className="text-xs text-zinc-400 uppercase tracking-wider">Ticket9 Checkout</p>
              <h2 className="text-xl font-bold">{movie?.title}</h2>
              <p className="text-sm text-zinc-400">{planLabel}</p>
              <p className="text-3xl font-extrabold text-[#F59E0B]">₹{amount}</p>
              {orderStatus === "pending" && (
                <p className="text-xs text-amber-400 flex items-center justify-center gap-1.5 mt-2">
                  <Clock className="h-3.5 w-3.5" /> Verifying payment — this updates instantly after admin approval.
                </p>
              )}
              {orderStatus === "pending" && whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-[0_4px_18px_rgba(16,185,129,0.25)] transition-colors hover:bg-emerald-600"
                >
                  <MessageCircle className="h-5 w-5" /> Send UTR on WhatsApp for Fast Approval
                </a>
              )}
            </div>

            {orderStatus !== "pending" && (
              <>
                {/* QR code */}
                <div className="flex flex-col items-center gap-2">
                  <div className="rounded-xl bg-white p-2.5">
                    <img
                      src={paymentSettings.qrImageUrl || "/paytm-qr.png"}
                      alt="Payment QR"
                      className="h-40 w-40 object-contain"
                      onError={(e) => {
                        e.target.src = "/paytm-qr.png";
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 text-center max-w-xs">
                    Scan with any UPI app (Paytm, PhonePe, GPay). After paying, submit the 12-digit UTR below.
                  </p>
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    onClick={handleDownloadQr}
                    variant="outline"
                    className="bg-white/5 border-white/10 text-white hover:bg-white/10 text-xs flex-col gap-1 h-16 rounded-xl"
                  >
                    <Download className="h-4 w-4" /> Download QR
                  </Button>
                  <Button
                    type="button"
                    onClick={handleCopyUpi}
                    variant="outline"
                    className="bg-white/5 border-white/10 text-white hover:bg-white/10 text-xs flex-col gap-1 h-16 rounded-xl"
                  >
                    {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied!" : "Copy UPI ID"}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleOpenUpi}
                    variant="outline"
                    className="bg-white/5 border-white/10 text-white hover:bg-white/10 text-xs flex-col gap-1 h-16 rounded-xl"
                  >
                    <ExternalLink className="h-4 w-4" /> Open UPI App
                  </Button>
                </div>

                {/* UTR Form */}
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">
                      12-digit UTR / Reference Number
                    </label>
                    <Input
                      value={utr}
                      onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="e.g. 123456789012"
                      inputMode="numeric"
                      className="bg-white/5 border-white/10 text-white tracking-widest text-center text-lg placeholder:text-zinc-600 placeholder:text-sm placeholder:tracking-normal"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#E50914] hover:bg-[#c40810] text-white font-semibold rounded-lg"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Payment Reference"}
                  </Button>
                </form>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ============ RENDER: Approved ============
  if (orderStatus === "approved") {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="bg-[#101018] border-emerald-500/30 text-white max-w-[95vw] sm:max-w-md rounded-2xl">
          <div className={`text-center space-y-4 py-4 ${approvedFlash ? "animate-[pulse_0.5s_ease-in-out_2]" : ""}`}>
            <CheckCircle2 className="h-16 w-16 text-emerald-400 mx-auto animate-[scale_0.3s_ease-out]" />
            <h2 className="text-2xl font-bold text-emerald-400">Payment Approved!</h2>
            <p className="text-sm text-zinc-400">
              Your Ticket9 pass for <span className="text-white font-medium">{movie?.title}</span> is ready.
            </p>
            <Button
              onClick={() => {
                window.location.href = `/watch/${movie.id}`;
              }}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg"
            >
              Watch Now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ============ RENDER: Rejected ============
  if (orderStatus === "rejected") {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="bg-[#101018] border-red-500/30 text-white max-w-[95vw] sm:max-w-md rounded-2xl">
          <div className="text-center space-y-4 py-4">
            <XCircle className="h-16 w-16 text-red-400 mx-auto" />
            <h2 className="text-2xl font-bold text-red-400">Payment Rejected</h2>
            <p className="text-sm text-zinc-400">Reason: {rejectReason}</p>
            <p className="text-xs text-zinc-500">
              Please double-check your UTR and try again, or contact support.
            </p>
            <Button
              onClick={handleResubmit}
              className="w-full bg-[#E50914] hover:bg-[#c40810] text-white font-semibold rounded-lg"
            >
              Try Again
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return null;
}
