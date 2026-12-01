/** Nettoie un numéro pour un lien tel: (+ et chiffres). */
export function toTelHref(raw: string): string | null {
  const cleaned = raw.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

/**
 * Ouvre le composeur sans naviguer hors de la page.
 * Évite l’erreur « IP a mis fin à la connexion » (Firefox / HTTP local).
 */
export function openTelDialer(telHref: string) {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  if (isIOS) {
    const a = document.createElement("a");
    a.href = telHref;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.setAttribute("src", telHref);
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "display:none;width:0;height:0;border:0;position:absolute;left:0;top:0;pointer-events:none";
  document.body.appendChild(iframe);
  window.setTimeout(() => iframe.remove(), 2000);
}
