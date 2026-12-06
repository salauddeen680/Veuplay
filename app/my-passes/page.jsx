"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Ticket,
  Timer,
  Eye,
  Play,
  Clock,
  CheckCircle2,
  XCircle,
  Hourglass,
  Film,
  ShoppingCart,
  MessageCircle,
} from "lucide-react";
import { useMyPasses, usePaymentSettings, formatCountdown } from "@/lib/hooks";
import { useAuth } from "@/lib/AuthContext";
import AuthModal from "@/components/AuthModal";

function LiveCountdown({ expiry }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const ms = expiry - now;
  return (
    <span className={ms <= 60 * 60 * 1000 ? "text-amber-400" : "text-emerald-400"}>
      {formatCountdown(ms)}
    </span>
  );
}

export default function MyPassesPage() {
  const { user, loading } = useAuth();
  const { passes, orders, loading: passesLoading } = useMyPasses();
  const paymentSettings = usePaymentSettings();
  const router = useRouter();
  const [showAuth, setShowAuth] = useState(false);

  if (loading || passesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <Ticket className="h-12 w-12 text-zinc-600" />
        <p className="text-xl text-white font-semibold">Log in to view your Ticket9 passes</p>
        <p className="text-sm text-zinc-400">Your rental passes and order history live here.</p>
        <Button onClick={() => setShowAuth(true)} className="bg-[#E50914] hover:bg-[#c40810] text-white rounded-xl">
          Log In / Sign Up
        </Button>
        <AuthModal open={showAuth} onClose={() => setShowAuth(false)} />
      </div>
    );
  }

  const now = Date.now();
  const isExpired = (p) => {
    const exp = p.expiresAt?.toMillis ? p.expiresAt.toMillis() : p.expiresAt;
    return p.status !== "active" || !exp || exp <= now || (p.viewsRemaining ?? 0) <= 0;
  };
  const activePasses = passes.filter((p) => !isExpired(p));
  const pastPasses = passes.filter(isExpired);

  const statusStyles = {
    pending: { color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/30", icon: Hourglass, label: "Pending" },
    approved: { color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/30", icon: CheckCircle2, label: "Approved" },
    rejected: { color: "text-red-400", bg: "bg-red-500/10 border-red-500/30", icon: XCircle, label: "Rejected" },
  };

  const formatTs = (ts) => {
    if (!ts) return "—";
    const d = ts.toMillis ? new Date(ts.toMillis()) : new Date(ts);
    return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">My Ticket9 Passes</h1>
        {paymentSettings.supportWhatsApp && (
          <a
            href={`https://wa.me/${paymentSettings.supportWhatsApp.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <MessageCircle className="h-4 w-4" /> Need Help? WhatsApp Support
          </a>
        )}
      </div>

      <Tabs defaultValue="active" className="w-full">
        <TabsList className="bg-white/5 border border-white/10 w-full justify-start overflow-x-auto rounded-xl">
          <TabsTrigger value="active" className="data-[state=active]:bg-[#E50914] data-[state=active]:text-white text-zinc-400">
            Active Passes ({activePasses.length})
          </TabsTrigger>
          <TabsTrigger value="orders" className="data-[state=active]:bg-[#E50914] data-[state=active]:text-white text-zinc-400">
            Order History ({orders.length})
          </TabsTrigger>
        </TabsList>

        {/* Active passes tab */}
        <TabsContent value="active" className="mt-6 space-y-4">
          {activePasses.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#12121c] p-10 text-center space-y-3">
              <Ticket className="h-10 w-10 text-zinc-600 mx-auto" />
              <p className="text-zinc-400">
                No active Ticket9 passes yet. Grab one from any trending movie.
              </p>
              <Link href="/">
                <Button className="bg-[#E50914] hover:bg-[#c40810] text-white rounded-xl">
                  Browse Trending Movies
                </Button>
              </Link>
            </div>
          ) : (
            activePasses.map((p) => {
              const exp = p.expiresAt?.toMillis ? p.expiresAt.toMillis() : p.expiresAt;
              const isCombo = p.allowedMovieId === "any";
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isCombo
                      ? "border-[#F59E0B]/40 bg-gradient-to-r from-[#F59E0B]/10 to-[#12121c]"
                      : "border-emerald-500/30 bg-emerald-500/5"
                  }`}
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      {isCombo && <Ticket className="h-4 w-4 text-[#F59E0B]" />}
                      <h3 className="font-bold text-white">
                        {isCombo ? "Any 2 Movies Combo" : p.movieTitle || "Movie Pass"}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Timer className="h-3.5 w-3.5" />
                        <LiveCountdown expiry={exp} />
                      </span>
                      <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5">
                        <Eye className="h-3 w-3" />
                        {p.viewsRemaining} View{p.viewsRemaining !== 1 ? "s" : ""} Left
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 capitalize">
                        {p.planType}
                      </span>
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      if (isCombo) router.push("/");
                      else router.push(`/watch/${p.allowedMovieId}`);
                    }}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl shrink-0"
                  >
                    <Play className="h-4 w-4 mr-1.5" /> Watch Now
                  </Button>
                </div>
              );
            })
          )}

          {pastPasses.length > 0 && (
            <>
              <h2 className="text-sm text-zinc-500 uppercase tracking-wider pt-4">Expired / Used</h2>
              {pastPasses.map((p) => (
                <div key={p.id} className="rounded-2xl border border-white/5 bg-[#0d0d15] p-4 opacity-60">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-zinc-400">
                      {p.allowedMovieId === "any" ? "Any 2 Movies Combo" : p.movieTitle || "Movie Pass"}
                    </h3>
                    <span className="text-xs text-zinc-500">Expired</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </TabsContent>

        {/* Order history tab */}
        <TabsContent value="orders" className="mt-6 space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#12121c] p-10 text-center space-y-3">
              <ShoppingCart className="h-10 w-10 text-zinc-600 mx-auto" />
              <p className="text-zinc-400">No orders yet.</p>
              <Link href="/">
                <Button className="bg-[#E50914] hover:bg-[#c40810] text-white rounded-xl">
                  Browse Movies
                </Button>
              </Link>
            </div>
          ) : (
            orders.map((o) => {
              const st = statusStyles[o.status] || statusStyles.pending;
              const Icon = st.icon;
              return (
                <div key={o.id} className={`rounded-2xl border p-5 ${st.bg}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 shrink-0 ${st.color}`} />
                        <h3 className="font-semibold text-white truncate">{o.movieTitle}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                        <span className={`font-semibold ${st.color}`}>{st.label}</span>
                        <span>₹{o.amount} • {o.planType === "combo" ? "Combo" : "Single"}</span>
                        <span>UTR: <span className="font-mono text-zinc-200">{o.utr}</span></span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formatTs(o.createdAt)}
                        </span>
                      </div>
                      {o.status === "rejected" && o.rejectReason && (
                        <p className="text-xs text-red-400">Reason: {o.rejectReason}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
