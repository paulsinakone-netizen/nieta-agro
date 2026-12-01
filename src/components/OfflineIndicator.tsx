import { WifiOff, RefreshCw, CloudUpload } from "lucide-react";
import { useOfflineSync } from "@/hooks/use-offline-sync";
import { syncQueue } from "@/lib/offline-queue";
import { syncMessageQueue } from "@/lib/message-queue";

/**
 * Bandeau discret hors-ligne / file d'attente (annonces + messages).
 */
export function OfflineIndicator() {
  const { online, pending, pendingAnnonces, pendingMessages, syncing } = useOfflineSync();

  if (online && pending === 0) return null;

  const pendingLabel = (() => {
    const parts: string[] = [];
    if (pendingAnnonces > 0) {
      parts.push(`${pendingAnnonces} annonce${pendingAnnonces > 1 ? "s" : ""}`);
    }
    if (pendingMessages > 0) {
      parts.push(`${pendingMessages} message${pendingMessages > 1 ? "s" : ""}`);
    }
    return parts.join(" · ");
  })();

  return (
    <div className="fixed top-[var(--mobile-header-h,4rem)] md:top-16 left-1/2 -translate-x-1/2 z-40 max-w-md w-[calc(100%-2rem)]">
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-2xl border text-sm font-medium ${
          !online
            ? "bg-amber-50/95 dark:bg-amber-950/90 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100"
            : "bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
        }`}
      >
        {!online ? (
          <>
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="flex-1">
              Hors connexion
              {pending > 0 ? ` — ${pendingLabel} en attente` : " — synchronisation automatique"}
            </span>
          </>
        ) : syncing ? (
          <>
            <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
            <span className="flex-1">Synchronisation en cours…</span>
          </>
        ) : (
          <>
            <CloudUpload className="w-4 h-4 shrink-0" />
            <span className="flex-1">{pendingLabel} à synchroniser</span>
            <button
              type="button"
              onClick={() => {
                void syncQueue();
                void syncMessageQueue();
              }}
              className="text-xs font-semibold underline underline-offset-2 hover:no-underline"
            >
              Réessayer
            </button>
          </>
        )}
      </div>
    </div>
  );
}
