import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BrandWordmark } from "@/components/BrandMark";
import { Loader2, Eye, EyeOff, CheckCircle2, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({ meta: [{ title: "Nouveau mot de passe — Nièta Agro" }] }),
});

const AUTH_SHELL_BG =
  "bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900 via-emerald-950 to-slate-950";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Détection du type=recovery via hash ou session active.
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash.includes("type=recovery") || hash.includes("access_token")) {
      setReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setReady(!!data.session);
      if (!data.session) setError("Lien de réinitialisation invalide ou expiré.");
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setTimeout(() => navigate({ to: "/auth", replace: true }), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-8 ${AUTH_SHELL_BG}`}>
      <div className="mb-5 flex w-full max-w-md justify-center">
        <BrandWordmark size="md" variant="light" short className="justify-center" />
      </div>

      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-gradient-to-b from-white via-white to-emerald-50/30 p-6 shadow-xl shadow-emerald-950/20 ring-1 ring-white/15 sm:p-8">
        <Link
          to="/auth"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Retour à la connexion
        </Link>

        <h1 className="mb-1 text-lg font-extrabold tracking-tight text-slate-900">
          Nouveau mot de passe
        </h1>
        <p className="mb-5 text-sm font-medium text-slate-500">
          Choisissez un mot de passe sécurisé (min. 6 caractères).
        </p>

        {done ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/15">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">Mot de passe mis à jour !</p>
            <p className="mt-1 text-xs font-medium text-slate-500">Redirection…</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-slate-700">
                Nouveau mot de passe *
              </span>
              <div className="relative">
                <input
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="agro-input w-full rounded-2xl border-emerald-900/10 pr-11 shadow-sm shadow-emerald-950/5 focus:border-emerald-600 focus:ring-emerald-600/20"
                  required
                  minLength={6}
                  maxLength={72}
                  disabled={!ready}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-emerald-700/55 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-slate-700">Confirmer *</span>
              <input
                type={showPwd ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="agro-input w-full rounded-2xl border-emerald-900/10 shadow-sm shadow-emerald-950/5 focus:border-emerald-600 focus:ring-emerald-600/20"
                required
                minLength={6}
                maxLength={72}
                disabled={!ready}
              />
            </label>

            {error && (
              <div className="rounded-2xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !ready}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-md shadow-emerald-900/25 ring-1 ring-emerald-900/10 transition-colors hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enregistrer
            </button>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-[10px] tracking-tight text-emerald-100/35">
        Nièta Agro — 2026
      </p>
    </div>
  );
}
