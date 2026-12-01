import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { AnnonceForm } from "@/components/AnnonceForm";
import { SorghoMedallion } from "@/components/BrandMark";

const publierSearchSchema = z.object({
  /** Depuis Profil → « Publier un Réel » : ouvre l’étape Médias */
  focus: z.literal("reel").optional(),
});

export const Route = createFileRoute("/_authenticated/publier")({
  component: PublierPage,
  validateSearch: publierSearchSchema,
  head: () => ({
    meta: [{ title: "Publier une annonce — Nièta Agro" }],
  }),
});

/**
 * Tunnel de publication — même shell qu'Accueil / Explorer (fond radial + carte blanche).
 * Bottom nav masquée via BottomNav (pathname === /publier).
 * Desktop : AppHeader standard · Mobile : mini-header inchangé.
 */
function PublierPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const { focus } = Route.useSearch();

  const handleCancel = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === "number" && idx > 0) {
      router.history.back();
      return;
    }
    void navigate({ to: "/accueil" });
  };

  return (
    <section className="relative flex h-full min-h-0 w-full flex-col bg-transparent px-4 pb-4 max-md:pt-[calc(1rem+env(safe-area-inset-top))] md:mb-12 md:mt-8 md:px-6 md:pt-16 sm:px-6">
      {/* Mini-header mobile uniquement — desktop = AppHeader */}
      <div className="mx-auto mb-4 flex w-full max-w-4xl items-center justify-between gap-4 md:hidden">
        <Link
          to="/accueil"
          className="flex min-w-0 cursor-pointer items-center gap-3"
          aria-label="Nièta Agro — Accueil"
        >
          <SorghoMedallion
            className="h-10 w-10 shrink-0 lg:h-11 lg:w-11"
            ringClassName="ring-2 ring-emerald-900/10 ring-offset-1 ring-offset-transparent"
          />
          <div className="min-w-0 leading-tight">
            <div className="whitespace-nowrap font-sans text-[15px] font-extrabold tracking-tight text-slate-900 md:text-lg">
              Nièta Agro
            </div>
            <div className="mt-0.5 truncate font-sans text-xs font-medium tracking-wide text-slate-600">
              Cultiver, Élever, Réussir
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-emerald-300 bg-white px-3 py-2 font-sans text-sm font-semibold tracking-tight text-emerald-800 shadow-sm shadow-emerald-950/5 transition-colors duration-200 hover:bg-emerald-50"
        >
          <span aria-hidden>←</span> Retour
        </button>
      </div>

      <div
        data-publier-scroll
        className="relative z-10 mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-x-hidden overflow-y-auto rounded-2xl bg-white p-4 pb-8 shadow-xl shadow-emerald-950/15 ring-1 ring-white/10 no-scrollbar max-md:max-h-[calc(100dvh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:p-6 md:mx-auto md:max-h-[calc(100vh-5rem)] md:max-w-3xl [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        <AnnonceForm focusReel={focus === "reel"} />
      </div>
    </section>
  );
}
