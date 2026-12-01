/**
 * Cercles / communes principaux par région (référentiel publication).
 * Clés = valeurs exactes de PUBLISH_REGION_OPTIONS dans AnnonceForm.
 */
export const MALI_CERCLES_BY_REGION: Record<string, readonly string[]> = {
  "Bamako (District)": [
    "Commune I",
    "Commune II",
    "Commune III",
    "Commune IV",
    "Commune V",
    "Commune VI",
  ],
  Kayes: [
    "Kayes",
    "Bafoulabé",
    "Diéma",
    "Kéniéba",
    "Kita",
    "Nioro du Sahel",
    "Yélimané",
  ],
  Koulikoro: [
    "Koulikoro",
    "Banamba",
    "Dioïla",
    "Kangaba",
    "Kati",
    "Kolokani",
    "Nara",
  ],
  Sikasso: [
    "Sikasso",
    "Bougouni",
    "Kadiolo",
    "Kolondiéba",
    "Koutiala",
    "Yanfolila",
    "Yorosso",
  ],
  Ségou: ["Ségou", "Barouéli", "Bla", "Macina", "Niono", "San", "Tominian"],
  Mopti: [
    "Mopti",
    "Bandiagara",
    "Bankass",
    "Djenné",
    "Douentza",
    "Koro",
    "Ténenkou",
    "Youwarou",
  ],
  Tombouctou: [
    "Tombouctou",
    "Diré",
    "Goundam",
    "Gourma-Rharous",
    "Niafunké",
  ],
  Gao: ["Gao", "Ansongo", "Bourem"],
  Kidal: ["Kidal", "Abeïbara", "Tessalit", "Tin-Essako"],
  Ménaka: ["Ménaka", "Andéramboukane", "Inékar", "Tidermène"],
  Taoudénit: ["Taoudénit", "Arawane", "Achouratt", "Al-Ourche", "Boujbeha", "Foum-Alba"],
};

/** Cercles / communes pour une région (liste vide si inconnue). */
export function getCerclesForRegion(region: string | null | undefined): readonly string[] {
  if (!region) return [];
  return MALI_CERCLES_BY_REGION[region] ?? [];
}
