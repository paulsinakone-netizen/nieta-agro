/**
 * Référentiel indicatifs internationaux — Markets régionaux (Mali, Burkina, Niger)
 * + diaspora (Sénégal, Côte d'Ivoire, Europe, USA).
 * Mali = défaut pour préserver l'expérience locale (zéro friction).
 */

export type CountryIso = "ML" | "BF" | "NE" | "SN" | "CI" | "FR" | "IT" | "ES" | "GB" | "US";

export type Country = {
  iso: CountryIso;
  /** Nom FR affiché dans le sélecteur. */
  name: string;
  /** Indicatif international avec « + ». */
  dial: string;
  /** Emoji drapeau (sans dépendance ICU). */
  flag: string;
  /** true = cœur du marché régional (Mali, Burkina Faso, Niger). */
  aes: boolean;
  /** Longueur nationale attendue (mobile). 0 = variable. */
  nationalLen: number;
  /** Regex stricte sur les chiffres nationaux (mobile). null = validation générique. */
  mobilePattern: RegExp | null;
};

/** Validation générique de secours (diaspora) : 6 à 12 chiffres, pas de 0 de tête strict. */
const GENERIC_MOBILE = /^\d{6,12}$/;

export const COUNTRIES: readonly Country[] = [
  // — Cœur AES —
  { iso: "ML", name: "Mali",           dial: "+223", flag: "🇲🇱", aes: true,  nationalLen: 8,  mobilePattern: /^[6-9]\d{7}$/ },
  { iso: "BF", name: "Burkina Faso",   dial: "+226", flag: "🇧🇫", aes: true,  nationalLen: 8,  mobilePattern: /^0[1-7]\d{6}$/ },
  { iso: "NE", name: "Niger",          dial: "+227", flag: "🇳🇪", aes: true,  nationalLen: 8,  mobilePattern: /^[89]\d{7}$/ },
  // — CEDEAO proche —
  { iso: "SN", name: "Sénégal",        dial: "+221", flag: "🇸🇳", aes: false, nationalLen: 9,  mobilePattern: /^7[05678]\d{7}$/ },
  { iso: "CI", name: "Côte d'Ivoire",  dial: "+225", flag: "🇨🇮", aes: false, nationalLen: 10, mobilePattern: /^0[157]\d{8}$/ },
  // — Diaspora / corporate —
  { iso: "FR", name: "France",         dial: "+33",  flag: "🇫🇷", aes: false, nationalLen: 9,  mobilePattern: /^[67]\d{8}$/ },
  { iso: "ES", name: "Espagne",        dial: "+34",  flag: "🇪🇸", aes: false, nationalLen: 9,  mobilePattern: /^[67]\d{8}$/ },
  { iso: "IT", name: "Italie",         dial: "+39",  flag: "🇮🇹", aes: false, nationalLen: 0,  mobilePattern: null },
  { iso: "GB", name: "Royaume-Uni",    dial: "+44",  flag: "🇬🇧", aes: false, nationalLen: 10, mobilePattern: /^7\d{9}$/ },
  { iso: "US", name: "États-Unis",     dial: "+1",   flag: "🇺🇸", aes: false, nationalLen: 10, mobilePattern: /^[2-9]\d{9}$/ },
] as const;

export const DEFAULT_COUNTRY_ISO: CountryIso = "ML";

const COUNTRIES_BY_ISO: ReadonlyMap<CountryIso, Country> = new Map(
  COUNTRIES.map((c) => [c.iso, c]),
);

export function getCountry(iso: CountryIso): Country {
  return COUNTRIES_BY_ISO.get(iso) ?? (COUNTRIES_BY_ISO.get("ML") as Country);
}

/** Extrait les chiffres nationaux d'une saisie brute (supprime indicatif tapé, espaces, tirets). */
export function toNationalDigits(raw: string, country: Country): string {
  let digits = raw.replace(/\D/g, "");
  const dialDigits = country.dial.replace("+", "");
  if (digits.startsWith(dialDigits)) digits = digits.slice(dialDigits.length);
  if (country.iso === "ML" && digits.startsWith("223")) digits = digits.slice(3);
  return digits;
}

/** Validation du numéro mobile selon le pays sélectionné. */
export function isValidNationalPhone(iso: CountryIso, nationalDigits: string): boolean {
  const c = getCountry(iso);
  if (!nationalDigits) return false;
  if (c.mobilePattern) return c.mobilePattern.test(nationalDigits);
  return GENERIC_MOBILE.test(nationalDigits);
}

/** Construit un E.164 complet (+dial + national) depuis une saisie brute. */
export function toE164(iso: CountryIso, raw: string): string {
  const c = getCountry(iso);
  return `${c.dial}${toNationalDigits(raw, c)}`;
}

/** Détecte le pays depuis un E.164 existant (affichage profilsDB). Retourne ML si inconnu. */
export function fromE164(e164: string): { iso: CountryIso; national: string } {
  const digits = (e164 || "").replace(/\D/g, "");
  // Tri par longueur d'indicatif décroissante (évite +22 vs +2xx).
  const sorted = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
  for (const c of sorted) {
    const dialDigits = c.dial.replace("+", "");
    if (digits.startsWith(dialDigits) && digits.length > dialDigits.length) {
      return { iso: c.iso, national: digits.slice(dialDigits.length) };
    }
  }
  return { iso: DEFAULT_COUNTRY_ISO, national: digits };
}

/** Format affichage international compact : +223 70 00 00 00 (2 par 2 après le 1er). */
export function formatInternational(iso: CountryIso, raw: string): string {
  const c = getCountry(iso);
  const n = toNationalDigits(raw, c);
  if (n.length <= 4) return `${c.dial} ${n}`;
  const head = n.slice(0, 2);
  const rest = n.slice(2).match(/.{1,2}/g)?.join(" ") ?? "";
  return `${c.dial} ${head} ${rest}`.trim();
}
