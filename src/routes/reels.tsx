import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { fetchReelsFeed, type ReelFeedItem } from "@/lib/reels";

export const Route = createFileRoute("/reels")({
  component: ReelsPage,
  head: () => ({ meta: [{ title: "Reels agricoles — Nièta Agro" }] }),
});

function ReelsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ReelFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    let alive = true;
    void fetchReelsFeed()
      .then((feed) => {
        if (alive) setItems(feed);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const pauseAllExcept = useCallback((index: number) => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return;
      if (i === index) {
        void v.play().catch(() => undefined);
      } else {
        v.pause();
        v.currentTime = 0;
      }
    });
  }, []);

  useEffect(() => {
    pauseAllExcept(activeIndex);
  }, [activeIndex, items.length, pauseAllExcept]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.65) continue;
          const idx = Number((entry.target as HTMLElement).dataset.index ?? "-1");
          if (idx >= 0) setActiveIndex(idx);
        }
      },
      { root, threshold: [0.65] },
    );

    root.querySelectorAll("[data-reel-slide]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length]);

  const contactVendor = (userId: string) => {
    void navigate({
      to: "/messages",
      search: { thread: `none:${userId}` },
    });
  };

  return (
    <div className="relative h-[100dvh] w-full bg-black text-white">
      <Link
        to="/accueil"
        className="absolute left-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md"
        aria-label="Retour"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>

      {loading ? (
        <div className="flex h-full flex-col justify-end bg-zinc-900 p-4" aria-busy="true" aria-label="Chargement des Reels">
          <div className="h-10 w-10 animate-pulse rounded-full bg-white/10" />
          <div className="mt-auto space-y-2 pb-8">
            <div className="h-4 w-40 animate-pulse rounded-lg bg-[#f0fdf4]/40" />
            <div className="h-3 w-56 animate-pulse rounded-lg bg-[#f0fdf4]/25" />
            <div className="mt-3 h-11 w-36 animate-pulse rounded-full bg-white/15" />
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          <p className="text-sm font-semibold text-white">Aucun Reel agricole pour le moment</p>
          <p className="mt-2 text-xs text-white/70">Publiez une courte vidéo depuis le formulaire Publier.</p>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory scroll-smooth [-webkit-overflow-scrolling:touch]"
        >
          {items.map((reel, index) => (
            <section
              key={reel.id}
              data-reel-slide
              data-index={index}
              className="relative h-[100dvh] w-full snap-start snap-always"
            >
              <video
                ref={(el) => {
                  videoRefs.current[index] = el;
                }}
                src={reel.videoUrl}
                poster={reel.thumbnailUrl ?? undefined}
                className="h-full w-full object-cover"
                playsInline
                muted={index !== activeIndex}
                loop
                preload="metadata"
              />

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-4 pb-8">
                <p className="text-sm font-bold text-white drop-shadow">{reel.vendorName}</p>
                {reel.region && (
                  <p className="mt-1 text-xs font-semibold text-white/90">{reel.region}</p>
                )}
                {reel.description && (
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-white/95">
                    {reel.description}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => contactVendor(reel.user_id)}
                  className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#10b981] px-4 py-2.5 text-xs font-bold text-white shadow-md active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Contacter
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
