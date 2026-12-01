/** Persistance et application du thème clair / sombre AMOLED. */
const KEY = "agroconnect.theme";

export type ThemeMode = "light" | "dark";

const THEME_COLOR_LIGHT = "#2d6a4f";
/** Noir pur — pixels OLED éteints. */
const THEME_COLOR_DARK = "#000000";

export function getStoredTheme(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v === "dark" || v === "light" ? v : null;
}

export function resolveTheme(): ThemeMode {
  const stored = getStoredTheme();
  if (stored) return stored;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function syncThemeColorMeta(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const color = mode === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute("content", color);
  }
}

export function applyTheme(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (mode === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  syncThemeColorMeta(mode);
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    /* ignore */
  }
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = resolveTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}

/** À appeler au démarrage de l'app (avant paint si possible). */
export function initTheme() {
  applyTheme(resolveTheme());
}
