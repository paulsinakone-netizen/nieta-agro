// Enregistrement du service worker généré par vite-plugin-pwa (workbox).
// Actif uniquement en production, hors iframe / hosts de preview, et honore `?sw=off`.

const APP_SW_PATH = "/sw.js";

function isPreviewHost(host: string) {
  return host.startsWith("id-preview--") || host.startsWith("preview--");
}

async function unregisterAppSW() {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return;
  const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
  for (const r of regs) {
    const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
    if (url.endsWith(APP_SW_PATH)) {
      await r.unregister().catch(() => {});
    }
  }
}

export function registerPwa() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  const inIframe = window.self !== window.top;
  const host = window.location.hostname;
  const killed = new URLSearchParams(window.location.search).get("sw") === "off";
  const isProd = import.meta.env.PROD;

  if (!isProd || inIframe || isPreviewHost(host) || killed) {
    void unregisterAppSW();
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(APP_SW_PATH, { scope: "/" }).catch(() => {
      /* ignore */
    });
  });
}
