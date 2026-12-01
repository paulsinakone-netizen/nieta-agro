import { useQuery } from "@tanstack/react-query";
import { weatherLabel, conseilAgricole } from "@/lib/mali-weather";
import { supabase } from "@/integrations/supabase/client";

/** Format attendu par le rendu du baromètre Accueil (identique à MARKET_BAROMETER). */
export type BarometreItem = {
  key: string;
  label: string;
  price: string;
  region: string;
  evolution: string;
  hausse: boolean;
};

// 1. Données de secours réalistes (Local Mock Data) si Supabase est déconnecté
const FALLBACK_BAROMETRE: BarometreItem[] = [
  { key: "mil", label: "Millet", price: "250 FCFA", region: "Ségou", evolution: "+2%", hausse: true },
  { key: "mais", label: "Maïs", price: "200 FCFA", region: "Sikasso", evolution: "-1%", hausse: false },
  { key: "riz", label: "Riz Local", price: "450 FCFA", region: "Mopti", evolution: "+5%", hausse: true },
];

const FALLBACK_METEO = {
  temperature: 32,
  condition: "Temps Ensoleillé",
  conseil: "Humidité favorable aux semis. Pensez à l'hydratation du bétail.",
  region: "Bamako",
  vent: "14 km/h",
  pluie: "0.2 mm",
  humidite: "68%",
  previsions: [
    { jour: "Mer. 12", temp: "33° / 24°", pluie: "10%", code: 0, condition: "Ensoleillé" },
    { jour: "Jeu. 13", temp: "31° / 23°", pluie: "25%", code: 2, condition: "Nuageux" },
    { jour: "Ven. 14", temp: "29° / 22°", pluie: "60%", code: 95, condition: "Orages" },
    { jour: "Sam. 15", temp: "30° / 22°", pluie: "40%", code: 81, condition: "Averses" },
    { jour: "Dim. 16", temp: "32° / 23°", pluie: "15%", code: 2, condition: "Éclaircies" },
    { jour: "Lun. 17", temp: "34° / 25°", pluie: "0%", code: 1, condition: "Serein" },
    { jour: "Mar. 18", temp: "33° / 24°", pluie: "10%", code: 0, condition: "Ensoleillé" },
  ],
};

// Clés uniques pour la gestion fine du cache TanStack Query
export const agroKeys = {
  barometre: ["barometre-prix"] as const,
  meteo: ["meteo-agricole"] as const,
};

/**
 * HOOK PREMIUM : Récupération des prix du Baromètre avec Cache Persistant
 * - staleTime: 5 minutes (l'application considère les données fraîches pendant 5 min)
 * - gcTime: 24 heures (les données restent stockées localement en tâche de fond)
 */
export function useBarometre() {
  return useQuery({
    queryKey: agroKeys.barometre,
    queryFn: async (): Promise<BarometreItem[]> => {
      try {
        const { data, error } = await supabase
          .from("market_prices")
          .select("slug,produit,prix,region,evolution")
          .order("date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(50);

        if (error || !data || data.length === 0) {
          return FALLBACK_BAROMETRE;
        }

        // Dernière entrée par produit
        const seen = new Set<string>();
        const latest = data.filter((r) => {
          if (seen.has(r.produit)) return false;
          seen.add(r.produit);
          return true;
        });

        return latest.map((r) => ({
          key: r.slug,
          label: r.produit,
          price: `${Number(r.prix)} FCFA`,
          region: r.region,
          hausse: (r.evolution ?? 0) >= 0,
          evolution: `${(r.evolution ?? 0) >= 0 ? "+" : ""}${Number(r.evolution ?? 0).toFixed(0)}%`,
        }));
      } catch {
        console.warn("Réseau instable ou Supabase déconnecté. Bascule sur les données de secours.");
        return FALLBACK_BAROMETRE;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 Minutes
    gcTime: 1000 * 60 * 60 * 24, // 24 Heures de rétention hors-ligne
    initialData: FALLBACK_BAROMETRE,
  });
}

/**
 * HOOK PREMIUM : Récupération de la météo agricole
 */
/** Une ligne de prévision journalière (rendue par la page Météo). */
export type PrevisionJour = {
  /** Ex. "Mer. 12" — weekday abrégé FR + jour du mois. */
  jour: string;
  /** Ex. "33° / 24°" — max / min arrondis. */
  temp: string;
  /** Ex. "25%" (probabilité max) ou "1.2 mm" si la probabilité n'est pas fournie. */
  pluie: string;
  /** Code WMO brut Open-Meteo (permet à l'UI de choisir l'icône). */
  code: number;
  /** Libellé FR via weatherLabel(). */
  condition: string;
};

export type MeteoAgricole = {
  temperature: number;
  condition: string;
  conseil: string;
  region: string;
  /** Tuiles détails — issues de `current` Open-Meteo. */
  vent: string;
  pluie: string;
  humidite: string;
  /** Prévisions journalières réelles (7 jours) issues de `daily` Open-Meteo. */
  previsions: PrevisionJour[];
};

/**
 * Données réelles Open-Meteo — Bamako, Mali (12.6392, -8.0029).
 * Repli sur les données de secours locales en cas d'erreur ou d'échec réseau.
 * Le fetch est borné par un timeout (AbortController) pour garantir que
 * isLoading repasse à false dans tous les cas (finally).
 */
async function fetchMeteoBamako(): Promise<MeteoAgricole> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000); // 8s max

  try {
    const url =
      "https://api.open-meteo.com/v1/forecast" +
      "?latitude=12.6392&longitude=-8.0029" +
      "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,precipitation_probability_max" +
      "&timezone=Africa%2FBamako";

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo indisponible (${res.status})`);

    const data = await res.json();
    // Open-Meteo expose `current` (API récente) ou `current_weather` (API héritée)
    const current = data?.current ?? data?.current_weather;
    const daily = data?.daily;
    if (!current) throw new Error("Réponse Open-Meteo inattendue");

    const temperature = Math.round(current.temperature_2m);
    const pluieMm = current.precipitation ?? daily?.precipitation_sum?.[0] ?? 0;
    const tempMax = daily?.temperature_2m_max?.[0] ?? current.temperature_2m ?? temperature;

    // Tuiles détails (vent / pluie / humidité) — mêmes unités et formats que le design.
    const vent = `${Math.round(current.wind_speed_10m ?? 0)} km/h`;
    const pluieJour = `${Number(current.precipitation ?? 0).toFixed(1)} mm`;
    const humidite = `${Math.round(current.relative_humidity_2m ?? 0)}%`;

    // Prévisions journalières réelles — mappées avec weatherLabel() (fonction existante).
    const times: string[] = Array.isArray(daily?.time) ? daily.time : [];
    const previsions: PrevisionJour[] = times.slice(0, 7).map((iso, i) => {
      const [y, m, d] = iso.split("-").map(Number);
      const date = new Date(y, (m ?? 1) - 1, d ?? 1);
      const jourLabel = new Intl.DateTimeFormat("fr-FR", {
        weekday: "short",
        day: "numeric",
      }).format(date);
      const code = daily?.weather_code?.[i];
      const mm = daily?.precipitation_sum?.[i];
      const prob = daily?.precipitation_probability_max?.[i];
      const pluieLabel =
        prob != null
          ? `${Math.round(prob)}%`
          : mm != null && mm > 0
            ? `${Number(mm).toFixed(1)} mm`
            : "0%";
      return {
        jour: jourLabel.charAt(0).toUpperCase() + jourLabel.slice(1),
        temp: `${Math.round(daily?.temperature_2m_max?.[i] ?? 0)}° / ${Math.round(daily?.temperature_2m_min?.[i] ?? 0)}°`,
        pluie: pluieLabel,
        code: typeof code === "number" ? code : 0,
        condition: weatherLabel(typeof code === "number" ? code : undefined),
      };
    });

    return {
      temperature,
      condition: weatherLabel(current.weather_code),
      conseil: conseilAgricole(pluieMm, tempMax),
      region: "Bamako",
      vent,
      pluie: pluieJour,
      humidite,
      previsions: previsions.length > 0 ? previsions : FALLBACK_METEO.previsions,
    };
  } catch (error) {
    console.warn("Météo Open-Meteo inaccessible — bascule sur les données de secours.", error);
    return FALLBACK_METEO;
  } finally {
    clearTimeout(timeout);
  }
}

export function useMeteoAgricole() {
  return useQuery({
    queryKey: agroKeys.meteo,
    queryFn: fetchMeteoBamako,
    staleTime: 1000 * 60 * 15, // 15 Minutes
    gcTime: 1000 * 60 * 60 * 24,
    retry: 0, // Le fallback est géré en interne — pas de retry bloquant
  });
}
