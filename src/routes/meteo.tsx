import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CloudSun, CloudRain, Sun, Wind, Droplets, CalendarDays, Info } from "lucide-react";
import { useMeteoAgricole } from "@/hooks/useAgroData";
import { AgroSkeleton } from "@/components/AgroSkeleton";
import { PageBackButton } from "@/components/PageBackButton";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/meteo")({
  component: MeteoPage,
  head: () => ({ meta: [{ title: "Météo — Nièta Agro" }] }),
});

/**
 * Icône météo selon le code WMO Open-Meteo.
 * Vocabulaire visuel existant conservé : Sun (dégagé), CloudSun (nuages/brouillard),
 * CloudRain (bruine, pluie, averses, orages).
 */
function iconForCode(code: number | undefined) {
  if (code == null) return Sun;
  if (code <= 1) return Sun;
  if (code <= 3 || code === 45 || code === 48) return CloudSun;
  return CloudRain;
}

function MeteoPageChrome({ children }: { children: ReactNode }) {
  return (
    <div className="w-full max-md:pb-4 md:pb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageBackButton label="← Retour" fallbackTo="/accueil" />
        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
          Météo
        </span>
      </div>
      {children}
    </div>
  );
}

function MeteoPage() {
  const { data: meteo, isLoading } = useMeteoAgricole();

  // Prévisions réelles Open-Meteo (hook) → icônes du design. Aucune donnée statique ici.
  const previsions = (meteo?.previsions ?? []).map((p) => ({ ...p, Icon: iconForCode(p.code) }));

  const handleInteraction = () => {
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
  };

  if (isLoading) {
    return (
      <MeteoPageChrome>
        <div className="mx-auto max-w-lg space-y-4">
          <AgroSkeleton className="h-16 w-full rounded-2xl" />
          <AgroSkeleton className="h-48 w-full rounded-2xl" />
          <AgroSkeleton className="h-64 w-full rounded-2xl" />
        </div>
      </MeteoPageChrome>
    );
  }

  return (
    <MeteoPageChrome>
      <div className="mx-auto max-w-lg space-y-4 text-slate-900">
        <div className="flex items-end justify-between gap-3 px-0.5">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900">Météo Agricole</h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Repères indicatifs — pas une station météo officielle
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {meteo?.region || "Mali"}
          </span>
        </div>

        <section
          onPointerDown={handleInteraction}
          className={cn(
            "relative overflow-hidden rounded-2xl p-5 text-white shadow-sm",
            "bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-700",
          )}
        >
          <div className="relative z-10 flex items-start justify-between">
            <div className="space-y-1">
              <span className="inline-flex rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-100 ring-1 ring-white/15">
                Aujourd&apos;hui
              </span>
              <p className="pt-2 text-4xl font-extrabold tracking-tight">
                {meteo?.temperature || 32}°C
              </p>
              <p className="text-xs font-semibold text-emerald-100/90">
                {meteo?.condition || "Temps Ensoleillé"} · Bamako District
              </p>
            </div>
            <CloudSun className="h-14 w-14 text-amber-300 stroke-[1.2]" />
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2 pt-5">
            {[
              { label: "Vent", val: meteo?.vent ?? "14 km/h", Icon: Wind },
              { label: "Pluie", val: meteo?.pluie ?? "0.2 mm", Icon: Droplets },
              { label: "Humidité", val: meteo?.humidite ?? "68%", Icon: Droplets },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center justify-center space-y-1 rounded-xl border border-white/10 bg-white/5 p-3 text-center backdrop-blur-md"
              >
                <item.Icon className="h-4 w-4 text-emerald-200" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-100/70">
                  {item.label}
                </span>
                <span className="text-xs font-extrabold tracking-tight">{item.val}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex shrink-0 rounded-xl bg-emerald-100 p-2 text-emerald-800">
            <Info className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Conseil tactique
            </h4>
            <p className="text-xs font-medium leading-relaxed text-slate-700">{meteo?.conseil}</p>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold tracking-tight text-slate-900">Prévisions décadaires</h3>
          </div>

          <div className="space-y-1">
            {previsions.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-4 items-center border-b border-slate-50 py-2 text-xs last:border-none"
              >
                <span className="font-bold text-slate-700">{item.jour}</span>
                <div className="flex justify-center">
                  <item.Icon
                    className={cn(
                      "h-4 w-4 stroke-[2]",
                      item.pluie !== "0%" ? "text-sky-500" : "text-amber-500",
                    )}
                  />
                </div>
                <span className="text-center font-semibold text-slate-400">
                  {item.pluie === "0%" ? "—" : item.pluie}
                </span>
                <span className="text-right font-extrabold tracking-tight text-slate-900">
                  {item.temp}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </MeteoPageChrome>
  );
}
