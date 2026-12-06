"use client";

import { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Ticket, Ban, Loader2, Save } from "lucide-react";
import { showToast } from "@/lib/showToast";

const DEFAULT_PAYMENT_SETTINGS = {
  qrImageUrl: "/paytm-qr.png",
  upiId: "",
  merchantName: "VeuPlay Ticket9",
  supportWhatsApp: "",
};

export default function AdminSettingsTab() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [paymentForm, setPaymentForm] = useState(DEFAULT_PAYMENT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, "watchPasses"), where("status", "==", "active"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setPasses(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.warn("AdminSettingsTab passes error:", err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    getDoc(doc(db, "settings", "payment"))
      .then((snap) => {
        if (snap.exists()) setPaymentForm({ ...DEFAULT_PAYMENT_SETTINGS, ...snap.data() });
      })
      .catch(() => {});
  }, []);

  const handleRevoke = async (pass) => {
    if (!db) return;
    setBusyId(pass.id);
    try {
      await updateDoc(doc(db, "watchPasses", pass.id), {
        status: "revoked",
        viewsRemaining: 0,
      });
      showToast({ title: "Pass revoked", description: pass.userEmail });
    } catch (err) {
      showToast({ title: "Revoke failed", description: err.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!db) {
      showToast({
        title: "Database not configured",
        description: "Settings could not be saved.",
        variant: "destructive",
      });
      return;
    }
    setSavingSettings(true);
    try {
      await setDoc(
        doc(db, "settings", "payment"),
        {
          qrImageUrl: paymentForm.qrImageUrl.trim() || "/paytm-qr.png",
          upiId: paymentForm.upiId.trim(),
          merchantName: paymentForm.merchantName.trim() || "VeuPlay Ticket9",
          supportWhatsApp: paymentForm.supportWhatsApp.trim(),
        },
        { merge: true }
      );
      showToast({ title: "Payment settings saved" });
    } catch (err) {
      showToast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSavingSettings(false);
    }
  };

  const fmtExpiry = (ts) => {
    if (!ts) return "—";
    const d = ts.toMillis ? new Date(ts.toMillis()) : new Date(ts);
    return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Active passes table */}
      <div className="lg:col-span-3 space-y-3">
        <h3 className="font-bold text-white flex items-center gap-2">
          <Ticket className="h-4 w-4 text-[#F59E0B]" /> Active Passes ({passes.length})
        </h3>

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[#E50914]" /></div>
        ) : passes.length === 0 ? (
          <p className="text-sm text-zinc-500 py-8 text-center">No active passes.</p>
        ) : (
          <div className="space-y-2">
            {passes.map((p) => (
              <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#12121c] p-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {p.allowedMovieId === "any" ? "Any 2 Movies Combo" : p.movieTitle || "Movie Pass"}
                  </p>
                  <p className="text-xs text-zinc-500 break-all">{p.userEmail}</p>
                  <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
                    <span className="rounded bg-white/5 px-1.5 py-0.5">{p.viewsRemaining}/{p.viewsTotal} views left</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5">Expires: {fmtExpiry(p.expiresAt)}</span>
                  </div>
                </div>
                <Button
                  onClick={() => handleRevoke(p)}
                  disabled={busyId === p.id}
                  variant="outline"
                  className="border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs rounded-lg shrink-0"
                >
                  {busyId === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4 mr-1" />}
                  Revoke Pass
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment settings form */}
      <form onSubmit={handleSaveSettings} className="lg:col-span-2 space-y-3 rounded-2xl border border-white/10 bg-[#12121c] p-5 h-fit">
        <h3 className="font-bold text-white">Payment Settings</h3>
        <p className="text-xs text-zinc-500">
          Controls the QR code and UPI details shown on Ticket9 checkout.
        </p>
        <Field label="Paytm QR Image URL">
          <Input
            value={paymentForm.qrImageUrl}
            onChange={(e) => setPaymentForm((f) => ({ ...f, qrImageUrl: e.target.value }))}
            placeholder="/paytm-qr.png or https://..."
            className={inputCls}
          />
        </Field>
        <Field label="UPI ID">
          <Input
            required
            value={paymentForm.upiId}
            onChange={(e) => setPaymentForm((f) => ({ ...f, upiId: e.target.value }))}
            placeholder="merchant@upi"
            className={inputCls}
          />
        </Field>
        <Field label="Merchant Name">
          <Input
            value={paymentForm.merchantName}
            onChange={(e) => setPaymentForm((f) => ({ ...f, merchantName: e.target.value }))}
            className={inputCls}
          />
        </Field>
        <Field label="Support WhatsApp Number">
          <Input
            value={paymentForm.supportWhatsApp}
            onChange={(e) => setPaymentForm((f) => ({ ...f, supportWhatsApp: e.target.value }))}
            placeholder="919876543210"
            className={inputCls}
          />
          <p className="text-[11px] text-zinc-500">Enter WhatsApp with country code, for example 919876543210.</p>
        </Field>
        <Button
          type="submit"
          disabled={savingSettings}
          className="w-full bg-[#E50914] hover:bg-[#c40810] text-white rounded-lg"
        >
          {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
          Save Settings
        </Button>
      </form>
    </div>
  );
}

const inputCls = "bg-white/5 border-white/10 text-white text-sm placeholder:text-zinc-600";

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-zinc-400">{label}</Label>
      {children}
    </div>
  );
}
