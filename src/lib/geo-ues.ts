/**
 * Référentiel géographique marchés régionaux — Mali (défaut), Burkina Faso, Niger.
 * Mali délègue aux libs existantes (`mali-regions.ts`, `mali-cercles.ts`)
 * pour une régression zéro sur les filtres et annonces historiques.
 */
import { MALI_REGIONS } from "@/lib/mali-regions";
import { getCerclesForRegion } from "@/lib/mali-cercles";
import type { CountryIso } from "@/lib/countries";

/** Iso des pays du marché régional (dépôt d'annonces). */
export type UesCountryIso = Extract<CountryIso, "ML" | "BF" | "NE">;

export const UES_PAYS: readonly { iso: UesCountryIso; name: string; flag: string }[] = [
  { iso: "ML", name: "Mali", flag: "🇲🇱" },
  { iso: "BF", name: "Burkina Faso", flag: "🇧🇫" },
  { iso: "NE", name: "Niger", flag: "🇳🇪" },
] as const;

/** 13 régions administratives du Burkina Faso. */
export const BF_REGIONS = [
  "Boucle du Mouhoun",
  "Cascades",
  "Centre",
  "Centre-Est",
  "Centre-Nord",
  "Centre-Ouest",
  "Centre-Sud",
  "Est",
  "Hauts-Bassins",
  "Nord",
  "Plateau-Central",
  "Sahel",
  "Sud-Ouest",
] as const;

/** 8 régions du Niger (+ Communauté Urbaine de Niamey). */
export const NE_REGIONS = [
  "Niamey (CU)",
  "Agadez",
  "Diffa",
  "Dosso",
  "Maradi",
  "Tahoua",
  "Tillabéri",
  "Zinder",
] as const;

/** Villes principales par région — Burkina Faso. */
const BF_VILLES: Readonly<Record<(typeof BF_REGIONS)[number], string[]>> = {
  "Boucle du Mouhoun": ["Dédougou", "Nouna", "Toma"],
  Cascades: ["Banfora", "Sindou"],
  Centre: ["Ouagadougou", "Saaba", "Komsilga"],
  "Centre-Est": ["Tenkodogo", "Garango", "Koupéla"],
  "Centre-Nord": ["Kaya", "Boussouma", "Zorgho"],
  "Centre-Ouest": ["Koudougou", "Réo", "Boromo"],
  "Centre-Sud": ["Manga", "Pô"],
  Est: ["Fada N'Gourma", "Bogandé"],
  "Hauts-Bassins": ["Bobo-Dioulasso", "Houndé", "Orodara"],
  Nord: ["Ouahigouya", "Yako", "Gourcy"],
  "Plateau-Central": ["Ziniaré", "Boussé"],
  Sahel: ["Dori", "Djibo", "Gorom-Gorom"],
  "Sud-Ouest": ["Gaoua", "Djigouéra"],
};

/** Villes principales par région — Niger. */
const NE_VILLES: Readonly<Record<(typeof NE_REGIONS)[number], string[]>> = {
  "Niamey (CU)": ["Niamey"],
  Agadez: ["Agadez", "Arlit", "Bilma"],
  Diffa: ["Diffa", "Maïné-Soroa"],
  Dosso: ["Dosso", "Gaya", "Loga"],
  Maradi: ["Maradi", "Guidan Roumdji", "Tessaoua"],
  Tahoua: ["Tahoua", "Birni N'Konni", "Illéla"],
  Tillabéri: ["Tillabéri", "Say", "Ouallam"],
  Zinder: ["Zinder", "Gouré", "Matamèye"],
};

/** Régions du pays sélectionné (Mali → référentiel existant). */
export function uesRegionsFor(iso: UesCountryIso): readonly string[] {
  if (iso === "BF") return BF_REGIONS;
  if (iso === "NE") return NE_REGIONS;
  return MALI_REGIONS;
}

/** Villes/communes d'une région du pays sélectionné. */
export function uesVillesFor(iso: UesCountryIso, region: string): string[] {
  if (iso === "BF") return BF_VILLES[region as (typeof BF_REGIONS)[number]] ?? [];
  if (iso === "NE") return NE_VILLES[region as (typeof NE_REGIONS)[number]] ?? [];
  return [...getCerclesForRegion(region)];
}

/** Garde-fou : la région appartient-elle au pays sélectionné ? */
export function isUesRegionOf(iso: UesCountryIso, region: string): boolean {
  return (uesRegionsFor(iso) as readonly string[]).includes(region);
}
