"use client";

import Link from "next/link";
import { Star, Clock, Languages, Play } from "lucide-react";

export default function MovieCard({ movie }) {
  if (!movie) return null;
  const genres = Array.isArray(movie.genre) ? movie.genre : [movie.genre].filter(Boolean);

  return (
    <Link
      href={`/movie/${movie.id}`}
      className="group relative rounded-xl overflow-hidden bg-[#12121c] border border-white/5 hover:border-[#E50914]/60 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_40px_-8px_rgba(229,9,20,0.4)]"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-zinc-900">
        {movie.posterUrl ? (
          <img
            src={movie.posterUrl}
            alt={movie.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-700">
            <Play className="h-10 w-10" />
          </div>
        )}

        {/* gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-80" />

        {/* price tag */}
        <span className="absolute top-2 right-2 rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-extrabold text-black shadow">
          ₹{movie.singlePrice ?? 9} • Ticket9
        </span>

        {/* hover play */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="rounded-full bg-[#E50914] p-3 shadow-lg scale-90 group-hover:scale-100 transition-transform">
            <Play className="h-5 w-5 text-white fill-white" />
          </div>
        </div>

        {/* bottom meta */}
        <div className="absolute bottom-0 inset-x-0 p-2.5">
          <h3 className="text-sm font-semibold text-white leading-tight line-clamp-1">
            {movie.title}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-300">
            <span className="flex items-center gap-0.5 text-[#F59E0B]">
              <Star className="h-3 w-3 fill-[#F59E0B]" /> {movie.rating || "—"}
            </span>
            <span className="flex items-center gap-0.5">
              <Clock className="h-3 w-3" /> {movie.duration || "—"}
            </span>
            <span className="flex items-center gap-0.5">
              <Languages className="h-3 w-3" /> {movie.language || "—"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
