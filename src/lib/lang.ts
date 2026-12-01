import { useSyncExternalStore } from "react";

export type Lang = "fr" | "bm";

const LANG_STORAGE_KEY = "agro-lang";

const DICTIONARY: Record<Lang, Record<string, string>> = {
  fr: {
    // Navigation
    nav_accueil: "Accueil",
    nav_explorer: "Explorer",
    nav_messagerie: "Messagerie",
    nav_profil: "Profil",
    // Bouton principal
    btn_publier: "Publier une annonce",
    // Accueil & Bannière
    home_tagline: "Le Carrefour de l'agro-business",
    home_decouvrir: "Découvrir les offres",
    home_cours: "Voir les cours",
    // Actions & Filtres
    action_rechercher: "Rechercher",
    action_tous: "Tous",
    action_acheter: "Acheter / Contacter",
    action_pro: "Passer en Pro",
    // Réglages / Profil
    settings_lang_label: "Langue de l'application",
    settings_lang_sub: "Français / Bambara",
    lang_fr: "Français",
    lang_bm: "Bambara",
    settings_compte_services: "Compte & services",
    settings_wallet: "Mon Wallet / Historique",
    settings_wallet_sub: "Paiements TOP, Urgent et Pro",
    settings_parametres: "Paramètres & Vérification",
    settings_aide: "Aide & Support WhatsApp",
    settings_aide_sub: "Réponse rapide via WhatsApp",
    settings_deconnexion: "Déconnexion",
    settings_langue: "Langue de l'application",
    // États
    etat_actif: "Actif",
    etat_vendu: "Vendu",
    etat_masque: "Masqué",
    etat_reserve: "Réservé",
    // Commun
    oui: "Oui",
    non: "Non",
    enregistrer: "Enregistrer",
    annuler: "Annuler",
    modifier: "Modifier",
    supprimer: "Supprimer",
  },
  bm: {
    // Navigation
    nav_accueil: "Daminè",
    nav_explorer: "Sugu lajè",
    nav_messagerie: "Cikanw",
    nav_profil: "N'ka profil",
    // Bouton principal
    btn_publier: "Feere fɛn bila",
    // Accueil & Bannière
    home_tagline: "Sɛnɛ ni baganmara sugu ba",
    home_decouvrir: "Fɛnw lajè",
    home_cours: "Sɔngɔw lajè",
    // Actions & Filtres
    action_rechercher: "Ɲini",
    action_tous: "Bɛɛ",
    action_acheter: "A sɔngɔ ɲininka",
    action_pro: "Taa Pro la",
    // Réglages / Profil
    settings_lang_label: "Lɔgɔlɛ tɔgɔ",
    settings_lang_sub: "Ɛ̀rɛsɛn / Bamanankan",
    lang_fr: "Ɛ̀rɛsɛn",
    lang_bm: "Bamanankan",
    settings_compte_services: "Kɔntɔ ni sèvisw",
    settings_wallet: "Wallet kɔnɔ",
    settings_wallet_sub: "Paiements TOP, Urgent et Pro",
    settings_parametres: "Paramètèrè",
    settings_aide: "Aide & Support WhatsApp",
    settings_aide_sub: "Bambara yelewen",
    settings_deconnexion: "Kɔnɔ kelen",
    settings_langue: "Lɔgɔlɛ tɔgɔ",
    // États
    etat_actif: "Dɔgɔw",
    etat_vendu: "Sɔngɛrɛ",
    etat_masque: "Kɔrɔrɛ",
    etat_reserve: "Fɛnɛrɛ",
    // Commun
    oui: "Hɛɛ",
    non: "A",
    enregistrer: "Kɔnɔ",
    annuler: "Sigi",
    modifier: "Dɔgɔna",
    supprimer: "Kurɛn",
  },
};

type State = {
  lang: Lang;
};

const state: State = {
  lang: (() => {
    try {
      const raw = localStorage.getItem(LANG_STORAGE_KEY);
      return raw === "bm" ? "bm" : "fr";
    } catch {
      return "fr";
    }
  })(),
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function getLang(): Lang {
  return state.lang;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

export function setLang(lang: Lang) {
  state.lang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
  emit();
}

export function t(key: string): string {
  const lang = state.lang;
  return DICTIONARY[lang][key] ?? DICTIONARY["fr"][key] ?? key;
}

export function useT() {
  const lang = useLang();
  return (key: string) => DICTIONARY[lang][key] ?? DICTIONARY["fr"][key] ?? key;
}