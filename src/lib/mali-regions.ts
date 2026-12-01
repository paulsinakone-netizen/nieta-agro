// Référentiel officiel des régions du Mali (+ District de Bamako).
export const MALI_REGIONS = [
  "Bamako (District)",
  "Kayes",
  "Koulikoro",
  "Sikasso",
  "Ségou",
  "Mopti",
  "Tombouctou",
  "Gao",
  "Kidal",
  "Taoudénit",
  "Ménaka",
  "Nioro du Sahel",
  "Kita",
  "Doïla",
  "San",
  "Bandiagara",
  "Douentza",
  "Ténenkou",
  "Gourma-Rharous",
] as const;

export type MaliRegion = (typeof MALI_REGIONS)[number];

export function regionSlug(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const MALI_REGION_OPTIONS = MALI_REGIONS.map((label) => ({
  value: regionSlug(label),
  label,
}));

/**
 * Aligne un libellé carte / URL / sessionStorage sur la valeur exacte du select
 * (ex. « Bamako » → « Bamako (District) »).
 */
export function resolveFilterRegionLabel(label: string): string {
  const raw = label.trim();
  if (!raw) return "";
  const slug = regionSlug(raw);
  const exact = MALI_REGIONS.find((r) => regionSlug(r) === slug);
  if (exact) return exact;
  const partial = MALI_REGIONS.find((r) => {
    const rs = regionSlug(r);
    return rs.includes(slug) || slug.includes(rs);
  });
  return partial ?? raw;
}
