// Coordonnées (lat, lon) des chefs-lieux des régions du Mali — utilisées par le module Météo.
import { MALI_REGIONS, regionSlug } from "./mali-regions";

const COORDS: Record<string, { lat: number; lon: number }> = {
  "bamako": { lat: 12.6392, lon: -8.0029 },
  "kayes": { lat: 14.4469, lon: -11.4456 },
  "koulikoro": { lat: 12.8628, lon: -7.5599 },
  "sikasso": { lat: 11.3176, lon: -5.6665 },
  "segou": { lat: 13.4317, lon: -6.2158 },
  "mopti": { lat: 14.4843, lon: -4.1826 },
  "tombouctou": { lat: 16.7735, lon: -3.0074 },
  "gao": { lat: 16.2716, lon: -0.0402 },
  "kidal": { lat: 18.4411, lon: 1.4078 },
  "taoudenit": { lat: 22.6753, lon: -3.9789 },
  "menaka": { lat: 15.9182, lon: 2.4023 },
  "nioro-du-sahel": { lat: 15.2296, lon: -9.5928 },
  "kita": { lat: 13.0349, lon: -9.4895 },
  "doila": { lat: 12.4667, lon: -7.9 },
  "san": { lat: 13.3035, lon: -4.8956 },
  "bandiagara": { lat: 14.3503, lon: -3.6104 },
  "douentza": { lat: 15.0022, lon: -2.9517 },
  "tenenkou": { lat: 14.4586, lon: -4.917 },
  "gourma-rharous": { lat: 16.8833, lon: -1.9167 },
};

export const METEO_REGIONS = MALI_REGIONS.map((label) => {
  const slug = regionSlug(label);
  return { slug, label, ...(COORDS[slug] ?? COORDS["bamako"]) };
});

export type MeteoRegion = (typeof METEO_REGIONS)[number];

export function getMeteoRegion(slug?: string | null): MeteoRegion {
  return METEO_REGIONS.find((r) => r.slug === slug) ?? METEO_REGIONS[0];
}

export const WEATHER_LABELS: Record<number, string> = {
  0: "Ciel dégagé",
  1: "Peu nuageux",
  2: "Partiellement nuageux",
  3: "Couvert",
  45: "Brouillard",
  48: "Brouillard givrant",
  51: "Bruine légère",
  53: "Bruine",
  55: "Bruine forte",
  61: "Pluie légère",
  63: "Pluie modérée",
  65: "Forte pluie",
  80: "Averses légères",
  81: "Averses",
  82: "Fortes averses",
  95: "Orage",
  96: "Orage avec grêle",
  99: "Orage violent",
};

export function weatherLabel(code: number | undefined) {
  if (code === undefined) return "—";
  return WEATHER_LABELS[code] ?? "Conditions variables";
}

/** Conseil agricole simple selon la pluie attendue et la température. */
export function conseilAgricole(pluieMm: number, tempMax: number) {
  if (pluieMm >= 20) return "Fortes pluies attendues : reportez les traitements et protégez les récoltes stockées.";
  if (pluieMm >= 5) return "Pluies utiles : bon moment pour les semis et le repiquage.";
  if (tempMax >= 40) return "Forte chaleur : arrosez tôt le matin ou en soirée, abreuvez le bétail.";
  if (pluieMm < 1) return "Temps sec : prévoyez l'irrigation et surveillez les points d'eau du troupeau.";
  return "Conditions stables : journée favorable aux travaux champêtres.";
}
