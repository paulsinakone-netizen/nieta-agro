import type { AgeGroup, Annonce, Sexe } from "@/lib/store";
import { MALI_REGIONS } from "@/lib/mali-regions";

/** Photos Unsplash stables par catégorie (démo uniquement). */
const PHOTOS: Record<string, string> = {
  betail: "https://images.unsplash.com/photo-1516467508483-a7212febe31a?w=800&q=80&auto=format&fit=crop",
  volaille: "https://images.unsplash.com/photo-1548550023-2bdb16420979?w=800&q=80&auto=format&fit=crop",
  animaux: "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800&q=80&auto=format&fit=crop",
  pisciculture: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&q=80&auto=format&fit=crop",
  miel: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80&auto=format&fit=crop",
  cereales: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=800&q=80&auto=format&fit=crop",
  legumes: "https://images.unsplash.com/photo-1597362925123-77861d3fbac7?w=800&q=80&auto=format&fit=crop",
  fruits: "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=800&q=80&auto=format&fit=crop",
  tubercules: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=800&q=80&auto=format&fit=crop",
  semences: "https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&q=80&auto=format&fit=crop",
  engrais: "https://images.unsplash.com/photo-1560493676-04071c5f57d1?w=800&q=80&auto=format&fit=crop",
  pesticides: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&q=80&auto=format&fit=crop",
  outillage: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&q=80&auto=format&fit=crop",
  materiel: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&q=80&auto=format&fit=crop",
  huiles: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&q=80&auto=format&fit=crop",
  farines: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&q=80&auto=format&fit=crop",
  jus: "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?w=800&q=80&auto=format&fit=crop",
  camions: "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=800&q=80&auto=format&fit=crop",
  stockage: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&q=80&auto=format&fit=crop",
  transport: "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=800&q=80&auto=format&fit=crop",
  veterinaires: "https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=800&q=80&auto=format&fit=crop",
  maindoeuvre: "https://images.unsplash.com/photo-1500937386664-56d0444df276?w=800&q=80&auto=format&fit=crop",
  foncier: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&q=80&auto=format&fit=crop",
  autre: "https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&q=80&auto=format&fit=crop",
};

const CATEGORIES = [
  "betail",
  "volaille",
  "animaux",
  "pisciculture",
  "miel",
  "cereales",
  "legumes",
  "fruits",
  "tubercules",
  "semences",
  "engrais",
  "pesticides",
  "outillage",
  "huiles",
  "farines",
  "jus",
  "camions",
  "stockage",
  "veterinaires",
  "maindoeuvre",
  "foncier",
  "autre",
] as const;

type Cat = (typeof CATEGORIES)[number];

const TITLES: Record<Cat, string[]> = {
  betail: ["Zébu Peul — mâle", "Chèvres Sahéliennes", "Moutons Bali-Bali", "Jument locale"],
  volaille: ["Poulets de chair", "Poules pondeuses", "Canards locaux", "Dindons"],
  animaux: ["Chiots bergers", "Lapins prêts à vendre", "Chats de ferme"],
  pisciculture: ["Tilapia frais", "Alevins de silure", "Poisson fumé"],
  miel: ["Miel de forêt", "Rayons d'abeilles", "Cire d'abeille"],
  cereales: ["Mil doré", "Riz local étuvé", "Maïs grain", "Sorgho"],
  legumes: ["Oignons violet", "Tomates fraîches", "Gombo", "Aubergines"],
  fruits: ["Mangues Kent", "Bananes plantain", "Papayes", "Oranges"],
  tubercules: ["Igname", "Patate douce", "Manioc frais", "Pomme de terre"],
  semences: ["Semences de mil", "Semences de maïs", "Semences maraîchères"],
  engrais: ["Engrais NPK 15-15-15", "Urée agricole", "Fumier composté"],
  pesticides: ["Insecticide bio", "Herbicide sélectif", "Fongicide cultures"],
  outillage: ["Motoculteur d'occasion", "Pompe solaire", "Charrue attelée"],
  huiles: ["Beurre de karité", "Huile d'arachide", "Huile de palme"],
  farines: ["Farine de mil", "Farine de maïs", "Produits séchés"],
  jus: ["Jus de bissap", "Jus de gingembre", "Boisson locale"],
  camions: ["Camion 10 T", "Pick-up bâché", "Triporteur marchandises"],
  stockage: ["Magasin céréales", "Entrepôt froid", "Hangar stockage"],
  veterinaires: ["Consultation vétérinaire", "Vaccination troupeau", "Soins animaux"],
  maindoeuvre: ["Main-d'œuvre saisonnière", "Aide récolte", "Ouvriers agricoles"],
  foncier: ["Parcelle cultivable", "Terrain agricole", "Bail foncier"],
  autre: ["Fourrage sec", "Services de conseil", "Emballages jute"],
};

const VILLES: Record<string, string> = {
  "Bamako (District)": "Bamako",
  Kayes: "Kayes",
  Koulikoro: "Kati",
  Sikasso: "Koutiala",
  Ségou: "Ségou",
  Mopti: "Mopti",
  Tombouctou: "Tombouctou",
  Gao: "Gao",
  Kidal: "Kidal",
  Taoudénit: "Taoudénit",
  Ménaka: "Ménaka",
  "Nioro du Sahel": "Nioro",
  Kita: "Kita",
  Doïla: "Doïla",
  San: "San",
  Bandiagara: "Bandiagara",
  Douentza: "Douentza",
  Ténenkou: "Ténenkou",
  "Gourma-Rharous": "Gourma-Rharous",
};

const VENDEURS = [
  "Amadou Diallo",
  "Fatoumata Traoré",
  "Ibrahim Koné",
  "Coopérative Sabati",
  "AgriSupply Mali",
  "Élevage Binké",
  "Oumar Ag Mohamed",
  "Trans Mali Express",
  "Institut Semences Sahel",
  "Aïssata Coulibaly",
];

const VENDEUR_ACTIVITES = [
  "Agriculteur",
  "Éleveur",
  "Transformateur",
  "Coopérative",
  "Fournisseur",
  "Éleveur",
  "Producteur",
  "Transporteur",
  "Fournisseur",
  "Commerçant / Acheteur",
] as const;

type Seed = {
  titre: string;
  categorie: Cat;
  region: string;
  prix: number;
  negociable?: boolean;
  urgent?: boolean;
  top?: boolean;
  pro?: boolean;
  quantite: string;
  description: string;
  race?: string;
  sexe?: Sexe;
  age?: AgeGroup;
  trajetFrom?: string;
  trajetTo?: string;
  capaciteTonnes?: number;
};

function buildAnnonce(seed: Seed, index: number): Annonce {
  const ville = VILLES[seed.region] ?? seed.region.replace(/\s*\(.*?\)\s*/g, "").trim();
  const vendeur = VENDEURS[index % VENDEURS.length];
  const vendeurActivite = VENDEUR_ACTIVITES[index % VENDEUR_ACTIVITES.length];
  const phoneTail = String(10_00_00 + (index % 90_000)).padStart(6, "0");
  const topUntil = seed.top ? Date.now() + (3 + (index % 5)) * 24 * 3600 * 1000 : undefined;
  return {
    id: `mock-${seed.categorie}-${index}-${ville.toLowerCase().replace(/\s+/g, "-")}`,
    titre: seed.titre,
    categorie: seed.categorie,
    prix: seed.prix,
    negociable: seed.negociable ?? true,
    urgent: seed.urgent ?? false,
    top: seed.top ?? false,
    topUntil,
    pro: seed.pro ?? index % 4 === 0,
    region: seed.region,
    ville,
    quantite: seed.quantite,
    description: seed.description,
    photo: PHOTOS[seed.categorie] ?? PHOTOS.autre,
    vendeur,
    vendeurActivite,
    vendeurId: `demo-vendeur-${(index % 12) + 1}`,
    telephone: `+223 7${phoneTail.slice(0, 1)} ${phoneTail.slice(1, 3)} ${phoneTail.slice(3, 5)} ${phoneTail.slice(5, 7)}`,
    whatsapp: `+223 7${phoneTail.slice(0, 1)} ${phoneTail.slice(1, 3)} ${phoneTail.slice(3, 5)} ${phoneTail.slice(5, 7)}`,
    status: "active",
    ownedByMe: false,
    createdAt: Date.now() - (index + 1) * 3600 * 1000,
    race: seed.race,
    sexe: seed.sexe,
    age: seed.age,
    trajetFrom: seed.trajetFrom,
    trajetTo: seed.trajetTo,
    capaciteTonnes: seed.capaciteTonnes,
  };
}

/** Catalogue de démonstration : ≥1 annonce / région MALI_REGIONS + couverture de toutes les catégories. */
function buildMockCatalog(): Annonce[] {
  const seeds: Seed[] = [];

  // 1) Une annonce par région (cycle des catégories)
  MALI_REGIONS.forEach((region, i) => {
    const categorie = CATEGORIES[i % CATEGORIES.length];
    const titlePool = TITLES[categorie];
    const titre = `${titlePool[i % titlePool.length]} — ${VILLES[region] ?? region}`;
    const livestock = categorie === "betail" || categorie === "volaille" || categorie === "animaux";
    seeds.push({
      titre,
      categorie,
      region,
      prix: 45_000 + i * 17_500,
      negociable: true,
      urgent: i % 5 === 0,
      top: i % 7 === 0,
      pro: i % 3 === 0,
      quantite: livestock ? `${1 + (i % 8)} tête(s)` : `${10 + i * 2} unités`,
      description: `Offre de démonstration pour ${region}. Qualité locale, contact direct vendeur.`,
      race: livestock ? (categorie === "betail" ? "Peul" : "Locale") : undefined,
      sexe: livestock ? ((["male", "femelle", "couple"] as const)[i % 3]) : undefined,
      age: livestock ? (i % 2 === 0 ? "adulte" : "jeune") : undefined,
      trajetFrom: categorie === "camions" ? region : undefined,
      trajetTo: categorie === "camions" ? "Bamako (District)" : undefined,
      capaciteTonnes: categorie === "camions" ? 5 + (i % 10) : undefined,
    });
  });

  // 2) Une annonce « signature » par catégorie (réparties sur les grandes régions)
  const hubRegions = [
    "Bamako (District)",
    "Ségou",
    "Sikasso",
    "Mopti",
    "Kayes",
    "Koulikoro",
    "Gao",
    "Tombouctou",
    "Kidal",
    "Ménaka",
    "San",
    "Bandiagara",
  ] as const;

  CATEGORIES.forEach((categorie, i) => {
    const region = hubRegions[i % hubRegions.length];
    const titlePool = TITLES[categorie];
    seeds.push({
      titre: `${titlePool[0]} (stock démo)`,
      categorie,
      region,
      prix: 55_000 + i * 22_000,
      negociable: categorie !== "engrais",
      urgent: categorie === "volaille" || categorie === "legumes",
      top: categorie === "cereales" || categorie === "camions",
      pro: true,
      quantite: categorie === "camions" ? "1 trajet" : "Lot complet",
      description: `Annonce factice catégorie « ${categorie} » pour tests Explorer / filtres.`,
      race: categorie === "betail" ? "Zébu" : categorie === "volaille" ? "Chair" : undefined,
      sexe: categorie === "betail" || categorie === "volaille" ? "male" : undefined,
      age: categorie === "betail" || categorie === "volaille" ? "adulte" : undefined,
      trajetFrom: categorie === "camions" ? "Bamako (District)" : undefined,
      trajetTo: categorie === "camions" ? "Ségou" : undefined,
      capaciteTonnes: categorie === "camions" ? 10 : undefined,
    });
  });

  // 3) Extras ciblés (scénarios urgents / TOP / transport)
  seeds.push(
    {
      titre: "Mil doré — 50 sacs (Ségou)",
      categorie: "cereales",
      region: "Ségou",
      prix: 185_000,
      top: true,
      pro: true,
      quantite: "50 sacs de 100 kg",
      description: "Mil de qualité export, récolte fraîche. Livraison possible vers Bamako.",
    },
    {
      titre: "Zébu Peul — mâle adulte",
      categorie: "betail",
      region: "Sikasso",
      prix: 450_000,
      urgent: true,
      quantite: "1 tête",
      description: "Zébu en bonne santé, vacciné. Visite à la ferme sur rendez-vous.",
      race: "Peul",
      sexe: "male",
      age: "adulte",
    },
    {
      titre: "Camion 10 T — Bamako → Ségou",
      categorie: "camions",
      region: "Bamako (District)",
      prix: 175_000,
      pro: true,
      quantite: "1 trajet / 10 tonnes",
      description: "Transport de céréales et denrées. Chauffeur expérimenté, bâchage inclus.",
      trajetFrom: "Bamako",
      trajetTo: "Ségou",
      capaciteTonnes: 10,
    },
    {
      titre: "Riz local étuvé — 30 sacs",
      categorie: "cereales",
      region: "Mopti",
      prix: 240_000,
      quantite: "30 sacs de 50 kg",
      description: "Riz de l'Office du Niger, grain long. Prix attractif pour revendeurs.",
    },
  );

  return seeds.map((s, i) => buildAnnonce(s, i));
}

/** Jeu fictif complet — ne jamais importer depuis l'UI ; passer par getMockAnnonces(). */
export const MOCK_ANNONCES: Annonce[] = buildMockCatalog();

/** Copie défensive pour injection store (évite mutations du catalogue). */
export function getMockAnnonces(): Annonce[] {
  return MOCK_ANNONCES.map((a) => ({ ...a }));
}
