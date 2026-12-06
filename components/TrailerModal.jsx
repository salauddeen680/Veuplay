"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";

export default function TrailerModal({ open, onClose, trailerUrl, title }) {
  const embedUrl = trailerUrl?.includes("youtube.com/embed/")
    ? trailerUrl
    : trailerUrl?.includes("youtube.com/watch?v=")
    ? trailerUrl.replace("watch?v=", "embed/")
    : trailerUrl?.includes("youtu.be/")
    ? trailerUrl.replace("youtu.be/", "www.youtube.com/embed/")
    : trailerUrl;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-black border-white/10 p-0 sm:max-w-3xl max-w-[98vw] rounded-xl overflow-hidden">
        <DialogTitle className="sr-only">{title} Trailer</DialogTitle>
        <div className="relative aspect-video w-full">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={`${title} trailer`}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full items-center justify-center text-zinc-500 text-sm">
              Trailer not available
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
