"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Star,
  Clock,
  Play,
  Ticket,
  Zap,
  CheckCircle2,
  Timer,
  Eye,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import TrailerModal from "@/components/TrailerModal";
import CheckoutModal from "@/components/CheckoutModal";
import AuthModal from "@/components/AuthModal";
import { useMovies, useMyPasses, formatCountdown } from "@/lib/hooks";
import { useAuth } from "@/lib/AuthContext";

export default function MovieDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { movies, loading: moviesLoading } = useMovies();
  const { passes, loading: passesLoading } = useMyPasses();
  const { user } = useAuth();

  const [trailerOpen, setTrailerOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState(null); // "single" | "combo"
  const [showAuth, setShowAuth] = useState(false);
  const [now, setNow] = useState(Date.now());

  const movie = movies.find((m) => m.id === id);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // find a valid active pass for this movie
  const activePass = passes.find((p) => {
    if (p.status !== "active") return false;
    const exp = p.expiresAt?.toMillis ? p.expiresAt.toMillis() : p.expiresAt;
    if (!exp || exp <= now) return false;
    if ((p.viewsRemaining ?? 0) <= 0) return false;
    return p.allowedMovieId === id || p.allowedMovieId === "any";
  });

  const passExpiry = activePass
    ? (activePass.expiresAt?.toMillis ? activePass.expiresAt.toMillis() : activePass.expiresAt)
    : 0;

  if (moviesLoading || passesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <p className="text-xl text-zinc-400">Movie not found.</p>
        <Button onClick={() => router.push("/")} variant="outline" className="border-white/20 text-white">
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Home
        </Button>
      </div>
    );
  }

  const genres = Array.isArray(movie.genre) ? movie.genre : [movie.genre].filter(Boolean);

  return (
    <div className="pb-20">
      {/* Full-bleed backdrop */}
      <section className="relative h-[45vh] sm:h-[55vh] min-h-[350px] w-full overflow-hidden">
        <img
          src={movie.bannerUrl || movie.posterUrl}
          alt={movie.title}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-[#0A0A0F]/60 to-[#0A0A0F]/20" />
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 rounded-full bg-black/50 backdrop-blur p-2.5 text-white hover:bg-black/70 transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 -mt-32 relative z-10">
        <div className="flex flex-col sm:flex-row gap-6">
          {/* Poster */}
          <div className="hidden sm:block shrink-0">
            <img
              src={movie.posterUrl}
              alt={movie.title}
              className="w-44 rounded-xl border border-white/10 shadow-2xl"
            />
          </div>

          {/* Details */}
          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap gap-2">
              {genres.filter(Boolean).map((g) => (
                <span
                  key={g}
                  className="rounded-full bg-white/5 border border-white/10 px-3 py-1 text-[11px] font-medium text-zinc-300"
                >
                  {g}
                </span>
              ))}
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight">
              {movie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
              <span className="flex items-center gap-1 text-[#F59E0B] font-semibold">
                <Star className="h-4 w-4 fill-[#F59E0B]" /> {movie.rating}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" /> {movie.duration}
              </span>
              <span>{movie.releaseYear}</span>
              <span className="rounded border border-white/30 px-1.5 py-0.5 text-[10px] uppercase">
                {movie.language}
              </span>
            </div>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              {movie.description}
            </p>

            {/* Trailer */}
            <Button
              onClick={() => setTrailerOpen(true)}
              variant="outline"
              className="bg-white/5 border-white/15 text-white hover:bg-white/10 rounded-xl"
            >
              <Play className="h-4 w-4 mr-2" /> Watch Free Trailer
            </Button>
          </div>
        </div>

        {/* Pass Active CTA */}
        {activePass ? (
          <div className="mt-10 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-emerald-400">Ticket9 Pass Active</h2>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-zinc-300">
              <span className="flex items-center gap-1.5">
                <Timer className="h-4 w-4 text-emerald-400" />
                {formatCountdown(passExpiry - now)}
              </span>
              <span className="flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-emerald-400" />
                {activePass.viewsRemaining} View{activePass.viewsRemaining !== 1 ? "s" : ""} Left
              </span>
            </div>
            <Button
              onClick={() => router.push(`/watch/${movie.id}`)}
              className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl px-8 py-3 shadow-[0_4px_24px_rgba(16,185,129,0.4)]"
            >
              <Play className="h-5 w-5 mr-2" /> Pass Active — Watch Now
            </Button>
          </div>
        ) : (
          /* Ticket9 Plan Cards */
          <div className="mt-10">
            <div className="flex items-center gap-2 mb-4">
              <Ticket className="h-5 w-5 text-[#F59E0B]" />
              <h2 className="text-xl font-bold text-white">Choose Your Ticket9 Pass</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Single Watch */}
              <button
                onClick={() => (user ? setCheckoutPlan("single") : setShowAuth(true))}
                className="group text-left rounded-2xl border border-white/10 bg-[#12121c] p-6 hover:border-[#E50914]/60 hover:shadow-[0_8px_32px_rgba(229,9,20,0.25)] transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-zinc-500">Ticket9</p>
                    <h3 className="text-lg font-bold text-white mt-1">Single Watch</h3>
                  </div>
                  <span className="text-3xl font-extrabold text-white">₹{movie.singlePrice ?? 9}</span>
                </div>
                <ul className="mt-4 space-y-2 text-sm text-zinc-400">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#E50914] mt-0.5 shrink-0" />
                    Watch this movie 1 time
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#E50914] mt-0.5 shrink-0" />
                    Valid for 48 hours (2 days) after approval
                  </li>
                </ul>
                <div className="mt-5 rounded-lg bg-[#E50914] group-hover:bg-[#c40810] text-center text-white font-semibold text-sm py-2.5 transition-colors">
                  Get Ticket9 Single — ₹{movie.singlePrice ?? 9}
                </div>
              </button>

              {/* Combo Saver */}
              <button
                onClick={() => (user ? setCheckoutPlan("combo") : setShowAuth(true))}
                className="group relative text-left rounded-2xl border-2 border-[#F59E0B]/50 bg-gradient-to-b from-[#F59E0B]/10 to-[#12121c] p-6 hover:border-[#F59E0B] hover:shadow-[0_8px_32px_rgba(245,158,11,0.25)] transition-all"
              >
                <span className="absolute -top-3 right-4 rounded-full bg-[#F59E0B] px-3 py-0.5 text-[11px] font-extrabold text-black">
                  Save ₹{(movie.singlePrice ?? 9) * 2 - (movie.comboPrice ?? 15)}
                </span>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#F59E0B]">Ticket9</p>
                    <h3 className="text-lg font-bold text-white mt-1">Combo Saver</h3>
                  </div>
                  <span className="text-3xl font-extrabold text-[#F59E0B]">₹{movie.comboPrice ?? 15}</span>
                </div>
                <ul className="mt-4 space-y-2 text-sm text-zinc-400">
                  <li className="flex items-start gap-2">
                    <Zap className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" />
                    2 Views total — watch the same movie twice OR any 2 movies once each
                  </li>
                  <li className="flex items-start gap-2">
                    <Zap className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" />
                    Valid for 48 hours (2 days) after approval
                  </li>
                </ul>
                <div className="mt-5 rounded-lg bg-[#F59E0B] group-hover:bg-[#d97706] text-center text-black font-bold text-sm py-2.5 transition-colors">
                  Get Ticket9 Combo — ₹{movie.comboPrice ?? 15}
                </div>
              </button>
            </div>
          </div>
        )}
      </section>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerUrl={movie.trailerUrl}
        title={movie.title}
      />
      <CheckoutModal
        open={!!checkoutPlan}
        onClose={() => setCheckoutPlan(null)}
        movie={movie}
        planType={checkoutPlan}
      />
      <AuthModal open={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
}
