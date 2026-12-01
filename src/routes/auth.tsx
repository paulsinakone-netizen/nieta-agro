import { createFileRoute, useNavigate, useSearch, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import {
  Loader2,
  Eye,
  EyeOff,
  User,
  Lock,
  MapPin,
  Phone,
  Mail,
  ArrowRight,
  ShoppingBag,
  Tractor,
  Truck,
  Users,
} from "lucide-react";
import { BrandWordmark } from "@/components/BrandMark";
import { successToast } from "@/lib/feedback";
import { MALI_REGIONS } from "@/lib/mali-regions";
import { UES_PAYS, uesRegionsFor, uesVillesFor, type UesCountryIso } from "@/lib/geo-ues";
import { toE164 } from "@/lib/countries";
import { CharteModal } from "@/components/CharteModal";
import { isDemoAuthAllowed, setDemoSession } from "@/lib/demo-auth";
import {
  getAuthEmailRedirectTo,
  usesPhoneOtp,
  requestPhoneOtp,
} from "@/lib/auth-delivery";
import { resolvePostAuthTarget } from "@/lib/auth-redirect";
import { playAuthSuccessChime } from "@/lib/splash-sound";

const tabSpring = { type: "spring" as const, stiffness: 300, damping: 25 };

/** Bouton principal — Connexion */
const AUTH_SUBMIT_BTN =
  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-0 bg-emerald-700 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-900/25 ring-1 ring-emerald-900/10 transition-colors hover:bg-emerald-800 disabled:pointer-events-none disabled:opacity-55";

/** Bouton principal — Inscription (légèrement plus compact) */
const AUTH_SUBMIT_BTN_SIGNUP =
  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-0 bg-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/25 ring-1 ring-emerald-900/10 transition-colors hover:bg-emerald-800 disabled:pointer-events-none disabled:opacity-55";

/** Champs Auth — typo unifiée 16px, contraste soleil */
const AUTH_INPUT = "agro-input-bare w-full min-w-0";

const AUTH_EYE_BTN =
  "mr-2 flex h-9 w-9 items-center justify-center rounded-xl text-emerald-700/55 transition-colors hover:bg-emerald-50 hover:text-emerald-800";

const searchSchema = z.object({
  redirect: z.string().optional(),
  mode: z.enum(["signin", "signup"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  component: AuthPage,
  head: () => ({ meta: [{ title: "Connexion — Nièta Agro" }] }),
});

const REGIONS = MALI_REGIONS;

const HERO_IMG =
  "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=1600&q=80&auto=format&fit=crop";

type UserRole = "acheteur" | "producteur" | "transporteur" | "cooperative";

const ROLES: Array<{
  id: UserRole;
  label: string;
  hint: string;
  icon: typeof ShoppingBag;
}> = [
  { id: "acheteur", label: "Acheteur", hint: "Acheter des produits", icon: ShoppingBag },
  { id: "producteur", label: "Producteur", hint: "Vendre vos récoltes", icon: Tractor },
  { id: "transporteur", label: "Transporteur", hint: "Livrer & acheminer", icon: Truck },
  { id: "cooperative", label: "Coopérative / GIE", hint: "Organisation collective", icon: Users },
];

function isInfraError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = String(err instanceof Error ? err.message : err);
  return /fetch|network|Failed to fetch|timeout|unavailable|ENOTFOUND|CORS|ECONN|AbortError|TypeError/i.test(
    msg,
  );
}

function withTimeout<T>(promise: Promise<T>, ms = 10000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

const AUTH_SHELL_BG =
  "bg-[#064e3b]";

function AuthPage() {
  const search = useSearch({ from: "/auth" });
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signin");
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const leaveTimerRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [ville, setVille] = useState("");
  const [region, setRegion] = useState("");
  const [role, setRole] = useState<UserRole>("producteur");
  const [charteOk, setCharteOk] = useState(false);
  const [charteOpen, setCharteOpen] = useState(false);

  useEffect(() => {
    if (search.mode === "signin" || search.mode === "signup") {
      setMode(search.mode);
    }
  }, [search.mode]);

  useEffect(() => {
    // Empêche l'autofill navigateur de peupler les champs au montage
    setIdentifier("");
    setPassword("");
    setConfirm("");
    setEmail("");
    setNom("");
    setPrenom("");
    setTelephone("");
    setVille("");
    setRegion("");
  }, []);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current != null) {
        window.clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) {
          goAfterAuth(search.redirect);
        }
      })
      .catch(() => {
        /* ignore — formulaire utilisable hors ligne */
      });
  }, []);

  function goAfterAuth(redirectRaw?: string | null) {
    const target = resolvePostAuthTarget(redirectRaw);
    void navigate({
      to: target.to as "/accueil",
      params: target.params as never,
      search: (target.search ?? {}) as never,
      replace: true,
    });
  }

  /** Connexion / inscription réussie : chime + zoom/fondu 400ms, puis redirect. */
  function celebrateAndGo(redirectRaw?: string | null) {
    if (leaving) return;
    try {
      playAuthSuccessChime();
    } catch {
      /* audio bloqué → on continue */
    }
    if (reduceMotion) {
      goAfterAuth(redirectRaw);
      return;
    }
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => {
      goAfterAuth(redirectRaw);
    }, 400);
  }

  function switchMode(next: "signin" | "signup") {
    setMode(next);
    setError(null);
    setPassword("");
    setConfirm("");
    void navigate({
      to: "/auth",
      search: (prev) => ({ ...prev, mode: next }),
      replace: true,
    });
  }

  function charteBlocked() {
    if (mode === "signup" && !charteOk) {
      setError("Veuillez accepter la charte de bonne conduite pour créer un compte.");
      return true;
    }
    return false;
  }

  function resolveEmail(input: string): string {
    const v = input.trim();
    if (v.includes("@")) return v;
    const digits = v.replace(/[^0-9]/g, "");
    return `phone_${digits}@agroconnect.ml`;
  }

  function toMaliE164(raw: string): string {
    const trimmed = raw.trim();
    const digits = trimmed.replace(/[^0-9]/g, "");
    if (trimmed.startsWith("+")) return `+${digits}`;
    if (digits.startsWith("223")) return `+${digits}`;
    return `+223${digits}`;
  }

  function roleLabel(r: UserRole) {
    if (r === "acheteur") return "Acheteur";
    if (r === "transporteur") return "Transporteur";
    if (r === "cooperative") return "Coopérative / GIE";
    return "Producteur / Vendeur";
  }

  function finishDemoSuccess(opts: { nom: string; email: string; role: string; isSignup: boolean }) {
    setDemoSession({
      nom: opts.nom,
      email: opts.email,
      role: opts.role,
    });
    successToast(
      opts.isSignup ? "Compte créé !" : "Connexion réussie",
      "Bienvenue sur Nièta Agro (mode démo).",
    );
    celebrateAndGo(search.redirect);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(15);
    } catch {
      /* ignore */
    }
    setError(null);
    if (charteBlocked()) return;
    setLoading(true);

    try {
      if (mode === "signup") {
        if (
          !nom.trim() ||
          !prenom.trim() ||
          !telephone.trim() ||
          !email.trim() ||
          !ville.trim() ||
          !region.trim()
        ) {
          throw new Error("Merci de remplir tous les champs.");
        }
        if (password.length < 6) {
          throw new Error("Le mot de passe doit contenir au moins 6 caractères.");
        }
        if (password !== confirm) {
          throw new Error("Les deux mots de passe ne correspondent pas.");
        }

        try {
          const { data: signData, error: signErr } = await withTimeout(
            supabase.auth.signUp({
              email: email.trim(),
              password,
              options: {
                emailRedirectTo: getAuthEmailRedirectTo(),
                data: {
                  nom: nom.trim(),
                  prenom: prenom.trim(),
                  telephone: telephone.trim(),
                  whatsapp: telephone.trim(),
                  ville: ville.trim(),
                  region: region.trim(),
                  activite: roleLabel(role),
                  role,
                },
              },
            }),
          );
          if (signErr) throw signErr;

          // Canal SMS Twilio : préparé, activé uniquement si VITE_AUTH_DELIVERY=twilio.
          if (usesPhoneOtp()) {
            const { error: otpErr } = await requestPhoneOtp(toMaliE164(telephone));
            if (otpErr && import.meta.env.DEV) {
              console.warn("[auth] requestPhoneOtp", otpErr.message);
            }
          }

          if (!signData.session) {
            successToast(
              "Vérifiez votre e-mail",
              "Confirmez votre adresse pour activer le compte, puis connectez-vous.",
            );
            switchMode("signin");
            return;
          }

          successToast("Compte créé !", "Bienvenue sur Nièta Agro.");
          celebrateAndGo(search.redirect);
        } catch (err) {
          if (isInfraError(err) || /timeout/i.test(String(err))) {
            throw new Error(
              "Inscription impossible hors ligne. Vérifiez le réseau, ou utilisez « Tester en mode Démo » depuis l'onglet Connexion.",
            );
          }
          throw err;
        }
      } else {
        if (!identifier.trim() || !password) {
          throw new Error("Identifiant et mot de passe requis.");
        }
        try {
          const { error: signErr } = await withTimeout(
            supabase.auth.signInWithPassword({
              email: resolveEmail(identifier),
              password,
            }),
          );
          if (signErr) throw signErr;
          successToast("Connexion réussie", "Bienvenue sur Nièta Agro.");
          celebrateAndGo(search.redirect);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (/Invalid login credentials/i.test(msg)) {
            throw new Error("Identifiant ou mot de passe incorrect.");
          }
          if (isInfraError(err) || /timeout/i.test(msg)) {
            if (isDemoAuthAllowed()) {
              finishDemoSuccess({
                nom: "Utilisateur Démo",
                email: resolveEmail(identifier),
                role: "Visiteur",
                isSignup: false,
              });
              return;
            }
            throw new Error(
              "Connexion impossible hors ligne. Vérifiez le réseau et réessayez.",
            );
          }
          throw err;
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Une erreur est survenue.";
      if (/already registered|already been registered/i.test(msg)) {
        setError("Un compte existe déjà. Connectez-vous.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      const { error: oauthErr } = await withTimeout(
        supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}${search.redirect ?? "/accueil"}`,
          },
        }),
      );
      if (oauthErr) throw oauthErr;
    } catch (err) {
      if (isInfraError(err) || /timeout/i.test(String(err))) {
        if (isDemoAuthAllowed()) {
          finishDemoSuccess({
            nom: "Compte Google Démo",
            email: "demo.google@agroconnect.ml",
            role: "Visiteur",
            isSignup: false,
          });
          return;
        }
        setError("Connexion Google impossible. Vérifiez le réseau et réessayez.");
        setLoading(false);
        return;
      }
      setError(err instanceof Error ? err.message : "Connexion Google impossible.");
      setLoading(false);
    }
  }

  function enterDemo() {
    if (!isDemoAuthAllowed()) return;
    setDemoSession({
      nom: "Visiteur Démo",
      email: "demo@agroconnect.ml",
      role: "Visiteur",
    });
    successToast("Mode démo", "Explorez Nièta Agro sans compte.");
    navigate({ to: "/explorer", replace: true });
  }

  return (
    <motion.div
      className={`relative min-h-[100dvh] w-full overflow-hidden ${AUTH_SHELL_BG} lg:grid lg:grid-cols-2`}
      animate={
        leaving
          ? { opacity: 0, scale: 1.04 }
          : { opacity: 1, scale: 1 }
      }
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      style={{ pointerEvents: leaving ? "none" : undefined }}
    >
      {/* Fond aurora premium — mobile plein écran ; desktop = colonne formulaire uniquement */}
      <div
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden lg:left-1/2 lg:right-0 lg:w-auto"
        aria-hidden
      >
        <div className="auth-aurora-bg absolute inset-0" />
        <motion.div
          className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-amber-400/25 blur-3xl"
          animate={
            reduceMotion
              ? undefined
              : { x: [0, 36, -12, 0], y: [0, 28, 8, 0], scale: [1, 1.12, 0.96, 1] }
          }
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 16, repeat: Infinity, ease: "easeInOut" }
          }
        />
        <motion.div
          className="absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl"
          animate={
            reduceMotion
              ? undefined
              : { x: [0, -40, 18, 0], y: [0, -24, 12, 0], scale: [1, 1.08, 1.14, 1] }
          }
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 20, repeat: Infinity, ease: "easeInOut", delay: 1.2 }
          }
        />
        <motion.div
          className="absolute left-1/3 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-400/20 blur-3xl"
          animate={
            reduceMotion
              ? undefined
              : { x: [0, 22, -28, 0], y: [0, -30, 16, 0], opacity: [0.45, 0.7, 0.5, 0.45] }
          }
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 14, repeat: Infinity, ease: "easeInOut", delay: 0.6 }
          }
        />
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/25 via-transparent to-emerald-950/40" />
      </div>

      {/* Colonne visuelle — desktop only */}
      <aside className="relative z-[1] hidden min-h-[100dvh] overflow-hidden lg:block">
        <img
          src={HERO_IMG}
          alt=""
          className="absolute inset-0 h-full w-full object-cover contrast-[1.08] saturate-[1.15] brightness-[1.02]"
        />
        {/* Overlay sombre — contraste texte en bas de l'image */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-900/45 to-amber-600/20"
        />
        <div
          className="pointer-events-none absolute -left-10 bottom-24 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl"
          aria-hidden
        />
        <div className="absolute bottom-0 left-0 right-0 z-10 space-y-3 p-10 font-sans">
          <span className="inline-flex rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
            {mode === "signin" ? "Connexion" : "Inscription"}
          </span>
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Le Carrefour de l&apos;agro-business du Mali
          </h2>
          <p className="max-w-md text-sm font-medium text-white">
            La plateforme de référence pour les producteurs, éleveurs, acheteurs et transporteurs.
          </p>
        </div>
      </aside>

      {/* Colonne formulaire — fond hérité du shell global + carte flottante */}
      <div
        className={`relative z-[1] flex min-h-[100dvh] flex-col items-center justify-center overflow-y-auto bg-transparent px-4 sm:px-8 md:py-8 ${
          mode === "signup"
            ? "py-3 max-md:pt-[calc(0.75rem+env(safe-area-inset-top))] max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
            : "py-6 max-md:pt-[calc(1.5rem+env(safe-area-inset-top))] max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:py-8"
        }`}
      >
        <div
          className={`relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm ${
            mode === "signup" ? "p-5" : "p-8"
          }`}
        >
          {/* Logo officiel */}
          <div className={`flex w-full justify-center ${mode === "signup" ? "mb-2.5" : "mb-6"}`}>
            <BrandWordmark
              size={mode === "signup" ? "sm" : "md"}
              variant="dark"
              short
              className="justify-center"
            />
          </div>

          {mode === "signin" ? (
            <div className="mb-4 flex justify-center lg:hidden">
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200/80">
                Connexion
              </span>
            </div>
          ) : null}

          {/* Segmented Control — Connexion / Inscription */}
          <div
            role="tablist"
            aria-label="Mode d'authentification"
            className={`relative grid grid-cols-2 gap-1 rounded-2xl bg-emerald-50 p-1 ring-1 ring-emerald-900/5 ${
              mode === "signup" ? "mb-3" : "mb-5"
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => switchMode("signin")}
              className={`relative z-10 rounded-xl text-sm font-semibold tracking-tight transition-colors duration-200 ${
                mode === "signup" ? "h-9" : "h-11"
              } ${mode === "signin" ? "text-emerald-800" : "text-slate-500 hover:text-slate-700"}`}
            >
              {mode === "signin" && (
                <motion.span
                  layoutId="auth-mode-pill"
                  className="absolute inset-0 rounded-xl bg-white shadow-sm shadow-emerald-950/10 ring-1 ring-emerald-900/5"
                  transition={reduceMotion ? { duration: 0 } : tabSpring}
                  aria-hidden
                />
              )}
              <span className="relative z-10">Connexion</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => switchMode("signup")}
              className={`relative z-10 rounded-xl text-sm font-semibold tracking-tight transition-colors duration-200 ${
                mode === "signup" ? "h-9" : "h-11"
              } ${mode === "signup" ? "text-emerald-800" : "text-slate-500 hover:text-slate-700"}`}
            >
              {mode === "signup" && (
                <motion.span
                  layoutId="auth-mode-pill"
                  className="absolute inset-0 rounded-xl bg-white shadow-sm shadow-emerald-950/10 ring-1 ring-emerald-900/5"
                  transition={reduceMotion ? { duration: 0 } : tabSpring}
                  aria-hidden
                />
              )}
              <span className="relative z-10">Inscription</span>
            </button>
          </div>

          {mode === "signin" ? (
            <p className="mb-4 text-center text-sm font-medium tracking-tight text-slate-500">
              Accédez à votre espace Nièta Agro.
            </p>
          ) : null}

          <form
            key={mode}
            onSubmit={handleSubmit}
            className={`w-full ${mode === "signup" ? "space-y-2" : "space-y-3"}`}
            autoComplete="off"
          >
            {mode === "signup" && (
              <>
                <div
                  role="tablist"
                  aria-label="Profil"
                  className="mb-2 grid grid-cols-2 gap-1 rounded-2xl bg-emerald-50/80 p-1 ring-1 ring-emerald-900/5"
                >
                  {ROLES.map((r) => {
                    const active = role === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setRole(r.id)}
                        className={`h-9 rounded-xl px-1 text-xs font-semibold tracking-tight transition-colors sm:text-sm ${
                          active
                            ? "bg-white text-emerald-800 shadow-sm shadow-emerald-950/10 ring-1 ring-emerald-900/8"
                            : "text-slate-600 hover:text-emerald-800"
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <IconField dense icon={<User className="w-4 h-4" />}>
                    <input
                      type="text"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      placeholder="Nom"
                      className={AUTH_INPUT}
                      required
                      maxLength={100}
                      autoComplete="family-name"
                      name="agro_nom"
                    />
                  </IconField>
                  <IconField dense icon={<User className="w-4 h-4" />}>
                    <input
                      type="text"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      placeholder="Prénom"
                      className={AUTH_INPUT}
                      required
                      maxLength={100}
                      autoComplete="given-name"
                      name="agro_prenom"
                    />
                  </IconField>
                </div>
                <IconField dense icon={<Phone className="w-4 h-4" />}>
                  <input
                    type="tel"
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="Numéro de téléphone"
                    className={AUTH_INPUT}
                    required
                    maxLength={30}
                    autoComplete="off"
                    name="agro_tel"
                  />
                </IconField>
                <div className="grid grid-cols-2 gap-2">
                  <IconField dense icon={<MapPin className="w-4 h-4" />}>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className={`${AUTH_INPUT} bg-transparent`}
                      required
                      autoComplete="off"
                      name="agro_region"
                    >
                      <option value="">Région</option>
                      {REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </IconField>
                  <IconField dense icon={<MapPin className="w-4 h-4" />}>
                    <input
                      type="text"
                      value={ville}
                      onChange={(e) => setVille(e.target.value)}
                      placeholder="Ville / cercle"
                      className={AUTH_INPUT}
                      required
                      maxLength={80}
                      autoComplete="off"
                      name="agro_ville"
                    />
                  </IconField>
                </div>
                <IconField dense icon={<Mail className="w-4 h-4" />}>
                  <input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Adresse e-mail"
                    className={AUTH_INPUT}
                    required
                    maxLength={255}
                    autoComplete="email"
                    name="email"
                  />
                </IconField>
              </>
            )}

            {mode === "signin" ? (
              <>
                <IconField icon={<User className="w-4 h-4" />}>
                  <input
                    type="text"
                    name="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Adresse e-mail ou numéro de téléphone"
                    className={AUTH_INPUT}
                    required
                    autoComplete="username"
                  />
                </IconField>

                <IconField
                  icon={<Lock className="w-4 h-4" />}
                  right={
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className={AUTH_EYE_BTN}
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                >
                  <input
                    type={showPwd ? "text" : "password"}
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mot de passe"
                    className={AUTH_INPUT}
                    required
                    minLength={6}
                    maxLength={72}
                    autoComplete="current-password"
                  />
                </IconField>
              </>
            ) : null}

            {mode === "signup" && (
              <>
                <IconField
                  dense
                  icon={<Lock className="w-4 h-4" />}
                  right={
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className={AUTH_EYE_BTN}
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                >
                  <input
                    type={showPwd ? "text" : "password"}
                    name="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mot de passe"
                    className={AUTH_INPUT}
                    required
                    minLength={6}
                    maxLength={72}
                    autoComplete="new-password"
                  />
                </IconField>
                <IconField
                  dense
                  icon={<Lock className="w-4 h-4" />}
                  right={
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? "Masquer la confirmation" : "Afficher la confirmation"}
                      className={AUTH_EYE_BTN}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                >
                  <input
                    type={showConfirm ? "text" : "password"}
                    name="confirm-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Confirmer le mot de passe"
                    className={AUTH_INPUT}
                    required
                    minLength={6}
                    maxLength={72}
                    autoComplete="new-password"
                  />
                </IconField>
              </>
            )}

            {mode === "signup" && (
              <div className="mt-1 flex items-center gap-2 rounded-xl bg-amber-50/50 px-2.5 py-2 text-xs ring-1 ring-amber-900/5">
                <input
                  id="charte"
                  type="checkbox"
                  checked={charteOk}
                  onChange={(e) => setCharteOk(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded accent-emerald-700"
                />
                <label htmlFor="charte" className="leading-snug text-slate-600">
                  J&apos;accepte la charte.{" "}
                  <button
                    type="button"
                    onClick={() => setCharteOpen(true)}
                    className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
                  >
                    Lire
                  </button>
                </label>
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || leaving || (mode === "signup" && !charteOk)}
              className={mode === "signin" ? `mt-1 ${AUTH_SUBMIT_BTN}` : AUTH_SUBMIT_BTN_SIGNUP}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "signup" ? "Créer mon compte" : "Se connecter"}
            </button>

            {mode === "signin" && (
              <div className="flex justify-end pt-0.5">
                <Link
                  to="/forgot-password"
                  className="text-[12px] font-semibold text-emerald-700/80 underline-offset-2 transition-colors hover:text-emerald-800 hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
            )}
          </form>

          {mode === "signin" && (
            <div className="mt-5 space-y-3">
              <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-800/35">
                <div className="h-px flex-1 bg-emerald-900/10" />
                <span>ou</span>
                <div className="h-px flex-1 bg-emerald-900/10" />
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-2xl border border-emerald-900/10 bg-white py-3 text-sm font-semibold text-slate-700 shadow-sm shadow-emerald-950/5 transition-colors hover:bg-emerald-50/50 disabled:opacity-55"
              >
                <GoogleIcon />
                Continuer avec Google
              </button>

              {isDemoAuthAllowed() ? (
              <button
                type="button"
                onClick={enterDemo}
                className="flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-amber-900/10 bg-gradient-to-r from-amber-50/80 to-white text-sm font-semibold tracking-tight text-slate-700 shadow-sm shadow-amber-950/5 transition-colors duration-200 hover:from-amber-50 hover:to-amber-50/60 active:scale-[0.985]"
              >
                <ArrowRight className="h-[18px] w-[18px] text-amber-700/80" strokeWidth={1.75} />
                Tester en mode Démo (Accès rapide)
              </button>
              ) : null}
            </div>
          )}
        </div>

        <p
          className={`pointer-events-none absolute left-0 right-0 z-10 text-center text-[10px] font-medium tracking-tight text-white/80 ${
            mode === "signup" ? "bottom-2" : "bottom-6"
          }`}
        >
          Nièta Agro — 2026
        </p>
      </div>

      <CharteModal open={charteOpen} onClose={() => setCharteOpen(false)} />
    </motion.div>
  );
}

function IconField({
  icon,
  right,
  dense,
  children,
}: {
  icon?: React.ReactNode;
  right?: React.ReactNode;
  dense?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative flex items-center rounded-2xl border border-emerald-900/10 bg-white shadow-sm shadow-emerald-950/5 transition-all duration-200 focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/10 ${
        dense ? "py-2" : "py-3"
      }`}
    >
      {icon && (
        <span className="flex shrink-0 items-center pl-3.5 pr-1.5 text-emerald-700/70">{icon}</span>
      )}
      <div className={`min-w-0 flex-1 ${icon ? "" : "pl-3.5"} ${right ? "pr-1" : "pr-3.5"}`}>
        {children}
      </div>
      {right}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
