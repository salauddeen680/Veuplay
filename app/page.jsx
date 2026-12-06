"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, Star, Clock, Play, Ticket, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import MovieCard from "@/components/MovieCard";
import TrailerModal from "@/components/TrailerModal";
import AuthModal from "@/components/AuthModal";
import { useMovies } from "@/lib/hooks";
import { useAuth } from "@/lib/AuthContext";

const GENRES = ["All", "Action", "Thriller", "Sci-Fi", "Horror", "Drama", "Comedy"];

export default function HomePage() {
  const { movies, loading } = useMovies();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");
  const [trailerMovie, setTrailerMovie] = useState(null);
  const [showAuth, setShowAuth] = useState(false);

  const featured = movies.find((m) => m.isFeatured) || movies[0];

  const filtered = useMemo(() => {
    let list = movies;
    if (genre !== "All") {
      list = list.filter((m) =>
        (Array.isArray(m.genre) ? m.genre : [m.genre])?.some(
          (g) => g?.toLowerCase() === genre.toLowerCase()
        )
      );
    }
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      list = list.filter((m) => m.title?.toLowerCase().includes(s));
    }
    return list;
  }, [movies, search, genre]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="pb-16">
      {/* Hero Spotlight */}
      {featured && (
        <section className="relative h-[62vh] min-h-[420px] sm:h-[75vh] w-full overflow-hidden">
          <img
            src={featured.bannerUrl || featured.posterUrl}
            alt={featured.title}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0F] via-[#0A0A0F]/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0F]/80 to-transparent" />

          <div className="relative h-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-col justify-end pb-12 sm:pb-20">
            <div className="max-w-2xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 px-3 py-1 text-[11px] font-bold text-[#ff4d55] uppercase tracking-wide">
                  <Sparkles className="h-3 w-3" /> Trending Movies Only • Ticket9
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 px-3 py-1 text-[11px] font-bold text-[#F59E0B]">
                  <Ticket className="h-3 w-3" /> From ₹{featured.singlePrice ?? 9}
                </span>
              </div>
              <h1 className="text-4xl sm:text-6xl font-extrabold text-white leading-tight">
                {featured.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-300">
                <span className="flex items-center gap-1 text-[#F59E0B]">
                  <Star className="h-4 w-4 fill-[#F59E0B]" /> {featured.rating}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" /> {featured.duration}
                </span>
                <span>{featured.releaseYear}</span>
                <span className="rounded border border-white/30 px-1.5 py-0.5 text-[10px] uppercase">
                  {featured.language}
                </span>
              </div>
              <p className="hidden sm:block text-sm text-zinc-300 line-clamp-2 leading-relaxed">
                {featured.description}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  onClick={() => setTrailerMovie(featured)}
                  variant="outline"
                  className="bg-white/10 backdrop-blur border-white/20 text-white hover:bg-white/20 rounded-xl px-5"
                >
                  <Play className="h-4 w-4 mr-2" /> Watch Trailer
                </Button>
                <Link href={`/movie/${featured.id}`}>
                  <Button className="bg-[#E50914] hover:bg-[#c40810] text-white font-bold rounded-xl px-5 shadow-[0_4px_24px_rgba(229,9,20,0.4)]">
                    <Ticket className="h-4 w-4 mr-2" /> Get Ticket9 (₹{featured.singlePrice ?? 9})
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Search + Genre filters */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-8 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trending movies..."
            className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-zinc-600 rounded-xl"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
          {GENRES.map((g) => (
            <button
              key={g}
              onClick={() => setGenre(g)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                genre === g
                  ? "bg-[#E50914] text-white shadow-[0_2px_12px_rgba(229,9,20,0.4)]"
                  : "bg-white/5 text-zinc-400 border border-white/10 hover:bg-white/10 hover:text-white"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </section>

      {/* Movie grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <h2 className="text-lg sm:text-2xl font-bold text-white mb-4">
          {genre === "All" ? "All Trending" : genre} Movies
          <span className="text-zinc-500 font-normal text-sm ml-2">
            {filtered.length} title{filtered.length !== 1 ? "s" : ""}
          </span>
        </h2>

        {filtered.length === 0 ? (
          <div className="py-20 text-center text-zinc-500">
            {movies.length === 0 && !search.trim() && genre === "All" ? (
              <>
                <p className="text-lg text-white font-semibold">Trending Movies Coming Soon</p>
                <p className="text-sm mt-1">Watch Starting at ₹9 with Ticket9</p>
              </>
            ) : (
              <>
                <p className="text-lg">No movies found</p>
                <p className="text-sm mt-1">Try a different search or genre.</p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
            {filtered.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>
        )}
      </section>

      <TrailerModal
        open={!!trailerMovie}
        onClose={() => setTrailerMovie(null)}
        trailerUrl={trailerMovie?.trailerUrl}
        title={trailerMovie?.title}
      />
      <AuthModal open={showAuth} onClose={() => setShowAuth(false)} />
    </div>
  );
}
