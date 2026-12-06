"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Ticket, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useMyPasses, useMovies } from "@/lib/hooks";
import { showToast } from "@/lib/showToast";

const OttVideoPlayer = dynamic(
  () => import("@/components/OttVideoPlayer"),
  { ssr: false, loading: () => (
    <div className="flex h-full items-center justify-center bg-black">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
    </div>
  ) }
);

export default function WatchPage() {
  const { movieId } = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { passes, loading: passesLoading } = useMyPasses();
  const { movies, loading: moviesLoading } = useMovies();

  const [streamData, setStreamData] = useState(null);
  const [streamError, setStreamError] = useState("");
  const [passExpired, setPassExpired] = useState(false);

  const movie = movies.find((m) => m.id === movieId);
  const activePass = passes.find((p) => {
    if (p.status !== "active") return false;
    const exp = p.expiresAt?.toMillis ? p.expiresAt.toMillis() : p.expiresAt;
    if (!exp || exp <= Date.now()) return false;
    if ((p.viewsRemaining ?? 0) <= 0) return false;
    return p.allowedMovieId === movieId || p.allowedMovieId === "any";
  });

  const loadStream = useCallback(async () => {
    if (!user) return;
    setStreamError("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ movieId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStreamError(data.error || "Could not start streaming.");
        return;
      }
      setStreamData(data);
    } catch (err) {
      console.warn("Stream load error:", err.message);
      setStreamError("Network error while starting stream.");
    }
  }, [user, movieId]);

  useEffect(() => {
    if (!authLoading && !passesLoading && user && activePass) {
      loadStream();
    }
  }, [authLoading, passesLoading, user, activePass, loadStream]);

  const handlePassExpired = useCallback(() => {
    setPassExpired(true);
    setStreamData(null);
    showToast({
      title: "Ticket9 Pass Expired",
      description: "Your 48-hour watch window has ended.",
      variant: "destructive",
    });
  }, []);

  if (authLoading || passesLoading || moviesLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-black">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return (
      <GuardScreen
        icon={<ShieldAlert className="h-12 w-12 text-[#F59E0B]" />}
        title="Login Required"
        subtitle="Sign in with your Ticket9 pass to watch this movie."
      >
        <Button onClick={() => router.push("/")} className="bg-[#E50914] hover:bg-[#c40810] text-white rounded-xl">
          Go to Home
        </Button>
      </GuardScreen>
    );
  }

  // No valid pass
  if (!activePass) {
    return (
      <GuardScreen
        icon={<Ticket className="h-12 w-12 text-[#F59E0B]" />}
        title={passExpired ? "Ticket9 Pass Expired" : "No Active Pass"}
        subtitle={
          passExpired
            ? "Your 48-hour watch window ended. Renew to continue watching."
            : "Get a Ticket9 pass (₹9) to start watching this movie."
        }
      >
        <Button
          onClick={() => router.push(`/movie/${movieId}`)}
          className="bg-[#F59E0B] hover:bg-[#d97706] text-black font-bold rounded-xl"
        >
          {passExpired ? "Renew Now" : "Get Ticket9 — ₹9"}
        </Button>
      </GuardScreen>
    );
  }

  // Stream error
  if (streamError && !streamData) {
    return (
      <GuardScreen
        icon={<ShieldAlert className="h-12 w-12 text-red-400" />}
        title="Playback Error"
        subtitle={streamError}
      >
        <div className="flex gap-3">
          <Button onClick={loadStream} className="bg-[#E50914] hover:bg-[#c40810] text-white rounded-xl">
            Retry
          </Button>
          <Button onClick={() => router.push(`/movie/${movieId}`)} variant="outline" className="border-white/20 text-white rounded-xl">
            Back
          </Button>
        </div>
      </GuardScreen>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] bg-black" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="relative w-full h-full">
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 z-50 rounded-full bg-black/60 backdrop-blur p-2.5 text-white hover:bg-black/80 transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        {streamData ? (
          <OttVideoPlayer
            movieId={movieId}
            streamData={streamData}
            user={user}
            userEmail={user.email}
            userUid={user.uid}
            onPassExpired={handlePassExpired}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-black">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
          </div>
        )}
      </div>
    </div>
  );
}

function GuardScreen({ icon, title, subtitle, children }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0A0A0F] gap-4 text-center px-6">
      {icon}
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="text-sm text-zinc-400 max-w-sm">{subtitle}</p>
      {children}
    </div>
  );
}
