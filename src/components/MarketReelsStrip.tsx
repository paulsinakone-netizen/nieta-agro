"use client";

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Play } from "lucide-react";
import { fetchReelsFeed, type ReelFeedItem } from "@/lib/reels";
import { cn } from "@/lib/utils";

function durationLabel(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const sec = 15 + (h % 16); // 15–30 s (format Réel)
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/**
 * Ruban horizontal compact — Explorer uniquement.
 * Hauteur ~100px ; masqué si aucun Réel (aucun espace perdu).
 */
export function MarketReelsStrip({ className }: { className?: string }) {
  const [items, setItems] = useState<ReelFeedItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchReelsFeed(12)
      .then((feed) => {
        if (alive) setItems(feed);
      })
      .catch(() => {
        if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (items !== null && items.length === 0) return null;

  return (
    <section
      className={cn("mb-1.5 w-full md:mb-2", className)}
      aria-label="Réels du Marché"
    >
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-[11px] font-bold tracking-tight text-slate-900 md:text-xs">
          Réels du Marché
        </h2>
        <Link
          to="/reels"
          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 hover:text-emerald-900"
        >
          Voir tout
          <ChevronRight className="h-3 w-3" />
        </Link>
      </div>

      <div
        className={cn(
          "flex gap-2 overflow-x-auto pb-0.5 [-webkit-overflow-scrolling:touch]",
          "no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {items === null
          ? [1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-[100px] w-[56px] shrink-0 animate-pulse rounded-xl bg-slate-100"
                aria-hidden
              />
            ))
          : items.map((reel) => {
              const place = (reel.region ?? "").replace(/\s*·\s*Mali$/i, "").trim();
              const caption = [reel.vendorName.split(" ")[0] || reel.vendorName, place]
                .filter(Boolean)
                .join(" · ");
              return (
                <Link
                  key={reel.id}
                  to="/reels"
                  className="group relative h-[100px] w-[56px] shrink-0 overflow-hidden rounded-xl border border-emerald-900/10 bg-slate-900 shadow-sm shadow-emerald-950/10"
                >
                  {reel.thumbnailUrl ? (
                    <img
                      src={reel.thumbnailUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform group-active:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      src={reel.videoUrl}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                    />
                  )}
                  <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-md bg-black/55 px-1 py-0.5 text-[8px] font-bold text-white backdrop-blur-sm">
                    <Play className="h-2 w-2 fill-white" aria-hidden />
                    Vidéo
                  </span>
                  <span className="absolute right-1 top-1 rounded-md bg-black/55 px-1 py-0.5 text-[8px] font-bold tabular-nums text-white backdrop-blur-sm">
                    {durationLabel(reel.id)}
                  </span>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-1 pb-1 pt-5">
                    <p className="truncate text-[8px] font-semibold leading-tight text-white">
                      {caption || "Producteur"}
                    </p>
                  </div>
                </Link>
              );
            })}
      </div>
    </section>
  );
}
