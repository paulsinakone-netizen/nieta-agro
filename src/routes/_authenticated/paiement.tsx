import { createFileRoute, useNavigate, useSearch, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Crown, Zap, Star, CheckCircle2, Loader2, Shield, ChevronDown, Check, Lock, Phone, CreditCard, Smartphone } from "lucide-react";
import { useStore, formatFCFA } from "@/lib/store";
import { PRO_MONTHLY_PRICE, PRO_YEARLY_PRICE } from "@/lib/pro-pricing";
import { queryKeys } from "@/lib/query-keys";
import { refreshProFromSupabase } from "@/lib/boosts";
import { errorToast } from "@/lib/feedback";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { PageBackButton } from "@/components/PageBackButton";
import { COUNTRIES, DEFAULT_COUNTRY_ISO, type CountryIso, isValidNationalPhone, toE164 } from "@/lib/countries";
import { Footer } from "@/components/layout/Footer";

const searchSchema = z.object({
  type: z.enum(["top", "urgent", "pro"]).default("top"),
  annonceId: z.string().optional(),
  provider: z.enum(["orange", "moov", "wave", "card"]).optional(),
  plan: z.enum(["monthly", "yearly"]).optional(),
  country: z.string().optional(),
  msisdn: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/paiement")({
  validateSearch: searchSchema,
  component: PaiementPage,
  head: () => ({ meta: [{ title: "Paiement — Ni뿯½ta Agro" }] }),
});

const OFFERS: Record<
  "top" | "urgent" | "pro",
  { label: string; price: number; icon: typeof Crown; desc: string; badge: string }
> = {
  top: {
    label: "뿯½pingler en TOP (7 jours)",
    price: 2500,
    icon: Crown,
    desc: "Votre annonce appara뿯½t en t뿯½te de liste pendant 7 jours.",
    badge: "Boost TOP",
  },
  urgent: {
    label: "Badge Urgent",
    price: 1000,
    icon: Zap,
    desc: "Badge 뿯½ Urgent 뿯½ pour attirer les acheteurs.",
    badge: "Urgent",
  },
  pro: {
    label: "뿯½leveur / Producteur Pro",
    price: PRO_MONTHLY_PRICE,
    icon: Star,
    desc: "Annonces permanentes, badge Fournisseur r뿯½gulier, visibilit뿯½ renforc뿯½e.",
    badge: "Abonnement Pro",
  },
};

type Provider = "orange" | "moov" | "wave" | "card";

const PROVIDER_CONFIG: Record<Provider, { label: string; color: string; bg: string }> = {
  orange: { label: "Orange Money", color: "text-[#FF7900]", bg: "bg-[#FF7900]/10" },
  moov:   { label: "Moov Money",   color: "text-[#0055A5]", bg: "bg-[#0055A5]/10" },
  wave:   { label: "Wave",         color: "text-[#1DC4FF]", bg: "bg-[#1DC4FF]/10" },
  card:   { label: "Carte bancaire", color: "text-[#EA580C]", bg: "bg-[#EA580C]/10" },
};

const PROVIDER_LABELS: Record<Provider, string> = {
  card: "Carte bancaire", orange: "Orange", moov: "Moov", wave: "Wave"
};

function PaiementPage() {
  const search = useSearch({ from: "/_authenticated/paiement" });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const annonces = useStore((s) => s.annonces);
  const annonce = search.annonceId ? annonces.find((a) => a.id === search.annonceId) : undefined;
  const offerKey = (search.type ?? "top") as "top" | "urgent" | "pro";
  const offer = OFFERS[offerKey];
  const isProOffer = offerKey === "pro";
  const initialPlan = search.plan ?? "monthly";

  const Icon = offer.icon;

  const [provider, setProvider] = useState<Provider>(search.provider ?? "orange");
  const [msisdnLocal, setMsisdnLocal] = useState(search.msisdn ?? "");
  const [countryIso, setCountryIso] = useState<CountryIso>(
    (search.country as CountryIso | undefined) ?? DEFAULT_COUNTRY_ISO,
  );
  const [countryPopoverOpen, setCountryPopoverOpen] = useState(false);
  const countryPopoverRef = useRef<HTMLButtonElement>(null);
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly">(initialPlan);
  const country = COUNTRIES.find((c) => c.iso === countryIso) ?? COUNTRIES[0];
  const displayPrice = isProOffer
    ? selectedPlan === "yearly"
      ? PRO_YEARLY_PRICE
      : PRO_MONTHLY_PRICE
    : offer.price;

  const [step, setStep] = useState<"form" | "pending" | "done">("form");
  const [txRef, setTxRef] = useState<string | null>(null);
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  useEffect(() => {
    if (step !== "pending" || !txRef) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void (async () => {
        const { data, error } = await supabase.functions.invoke("payment-status", {
          body: { transaction_ref: txRef },
        });
        if (cancelled || error) return;
        const status = data?.transaction?.status as "pending" | "paid" | "failed" | undefined;
        if (status === "paid") {
          await refreshProFromSupabase().catch(() => undefined);
          void queryClient.invalidateQueries({ queryKey: queryKeys.planStatus });
          setStep("done");
          window.setTimeout(
            () =>
              navigate({
                to: offerKey === "pro" ? "/profil" : "/mes-annonces",
                search: {},
              }),
            1500,
          );
        } else if (status === "failed") {
          setStep("form");
          setTxRef(null);
          errorToast("Paiement refus뿯½", "La transaction a 뿯½t뿯½ refus뿯½e par l'op뿯½rateur mobile.");
        }
      })();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [step, txRef, navigate, offerKey]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (countryPopoverOpen && countryPopoverRef.current && !countryPopoverRef.current.contains(e.target as Node)) {
        setCountryPopoverOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [countryPopoverOpen]);

    async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isProOffer) return;
    const local = msisdnLocal.replace(/\D/g, "");
    if (provider !== "card" && !isValidNationalPhone(countryIso, local)) {
      errorToast("T뿯½l뿯½phone invalide", "Indiquez un num뿯½ro de t뿯½l뿯½phone valide pour le pays s뿯½lectionn뿯½.");
      return;
    }
    const msisdn = toE164(countryIso, local);
    setStep("pending");
    try {
      const { data, error } = await supabase.functions.invoke("payment-init", {
        body: {
          provider,
          amount_xof: displayPrice,
          msisdn: msisdn,
          offer_type: offerKey,
          plan: isProOffer ? selectedPlan : undefined,
          annonce_id: offerKey === "pro" ? null : annonce ?? null,
        },
      });
      if (error) throw error;
      const ref = data?.transaction_ref as string | undefined;
      if (!ref) throw new Error("R뿯½f뿯½rence transaction manquante");

      const checkoutUrl = data?.checkout_url as string | null | undefined;
      if (!checkoutUrl) {
        setStep("form");
        setTxRef(null);
        errorToast(
          "Passerelle non configur뿯½e",
          "Le paiement Mobile Money n'est pas encore branch뿯½. Ajoutez PAYMENT_GATEWAY_BASE_URL et PAYMENT_GATEWAY_API_KEY c뿯½t뿯½ Supabase.",
        );
        return;
      }
      setTxRef(ref);
      window.open(checkoutUrl, "_blank", "noopener,noreferrer");
    } catch {
      setStep("form");
      errorToast(
        "Paiement non initialis뿯½",
        "Impossible de lancer le paiement s뿯½curis뿯½. V뿯½rifiez la connexion et r뿯½essayez.",
      );
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">


      <div className="mx-auto mb-2 w-full max-w-lg md:hidden">
        <PageBackButton label="뿯↽ Retour au profil" fallbackTo="/profil" />
      </div>

      <div className="max-w-5xl mx-auto px-4 py-2 grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
        {/* Left column (5 cols) — Recap & Benefits */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3">
            <div className="bg-[#14532D] text-white rounded-xl p-4 mb-3">
              <div className="flex items-center gap-2 mb-2">
                <Star className="h-5 w-5 text-[#FBBF24]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#FBBF24]/90">★ STATUT PRODUCTEUR PRO</span>
              </div>
              <h2 className="text-lg font-extrabold leading-snug">뿯½leveur / Producteur Pro</h2>
              <div className="mt-2 text-xl font-bold tabular-nums">{displayPrice.toLocaleString("fr-FR")} FCFA</div>
              <div className="mt-1 text-[11px] text-[#14532D]/80 font-medium">{selectedPlan === "yearly" ? "/ an" : "/ mois"}</div>
            </div>

            {isProOffer && (
              <div className="flex gap-2 mb-6">
                <button
                  type="button"
                  onClick={() => setSelectedPlan("monthly")}
                  className={cn(
                    "flex-1 rounded-xl border px-3 py-2 text-left transition-all",
                    selectedPlan === "monthly"
                      ? "border-[#14532D] bg-[#14532D]/10 text-[#14532D] font-semibold"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Mensuel</span>
                  <span className="block text-sm font-extrabold text-slate-900">{PRO_MONTHLY_PRICE.toLocaleString("fr-FR")} FCFA</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan("yearly")}
                  className={cn(
                    "flex-1 rounded-xl border px-3 py-2 text-left transition-all",
                    selectedPlan === "yearly"
                      ? "border-[#14532D] bg-[#14532D]/10 text-[#14532D] font-semibold"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Annuel 뿯½ -20%</span>
                  <span className="block text-sm font-extrabold text-slate-900">{PRO_YEARLY_PRICE.toLocaleString("fr-FR")} FCFA</span>
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D]" />
                <span className="text-sm font-medium text-slate-800 leading-relaxed">Annonces illimit뿯½es et permanentes</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D]" />
                <span className="text-sm font-medium text-slate-800 leading-relaxed">Badge de confiance v뿯½rifi뿯½</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D]" />
                <span className="text-sm font-medium text-slate-800 leading-relaxed">Visibilit뿯½ prioritaire en t뿯½te de l'Explorer</span>
              </div>
            </div>
          </div>
        </div>
        {/* Right column (7 cols) — Payment terminal */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3">
            <h3 className="text-lg font-extrabold text-slate-900 mb-3">Choisissez votre moyen de paiement</h3>

            <div className="grid grid-cols-2 gap-4 mb-4">
              {Object.entries(PROVIDER_CONFIG).map(([key, cfg]) => {
                const isActive = provider === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setProvider(key as Provider)}
                    aria-pressed={isActive}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-xl border p-4 transition-all duration-200 shadow-sm",
                      isActive
                        ? "border-2 border-[#14532D] bg-[#14532D]/5 shadow-[0_0_0_1px_#14532D]/20"
                        : "border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-md",
                    )}
                  >
                    {key === "orange" && (
                      <svg className="h-8 w-8 mb-2" viewBox="0 0 32 32" fill="none" role="img" aria-label="Orange Money">
                        <rect width="32" height="32" rx="8" fill="#000000" />
                        <path d="M8 16 L16 8 L24 16" stroke="#FF7900" strokeWidth="3" strokeLinecap="round" />
                        <path d="M8 16 L16 24 L24 16" stroke="#FF7900" strokeWidth="3" strokeLinecap="round" />
                        <path d="M16 8 L16 24" stroke="#FF7900" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
                      </svg>
                    )}
                    {key === "wave" && (
                      <svg className="h-8 w-8 mb-2" viewBox="0 0 32 32" fill="none" role="img" aria-label="Wave">
                        <rect width="32" height="32" rx="8" fill="#1DC4FF" />
                        <path d="M6 20 Q12 10 18 20 Q24 30 30 20" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                        <circle cx="14" cy="14" r="2" fill="white" opacity="0.9" />
                      </svg>
                    )}
                    {key === "moov" && (
                      <svg className="h-8 w-8 mb-2" viewBox="0 0 32 32" fill="none" role="img" aria-label="Moov Money">
                        <rect width="32" height="32" rx="8" fill="#0055A5" />
                        <path d="M8 8 L24 8 L24 24 L8 24 Z" stroke="white" strokeWidth="2" fill="none" />
                        <circle cx="16" cy="16" r="4" fill="white" />
                        <path d="M12 20 L16 16 L20 20" stroke="#FF7900" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                      </svg>
                    )}
                    {key === "card" && (
                      <div className="h-8 w-8 mb-2 relative">
                        <svg className="w-full h-full" viewBox="0 0 32 32" fill="none" role="img" aria-label="Carte bancaire">
                          <rect width="32" height="20" x="0" y="6" rx="4" fill="#EA580C" />
                          <circle cx="8" cy="16" r="3.5" fill="#F43F5E" opacity="0.9" />
                          <circle cx="14" cy="16" r="3.5" fill="#F97316" opacity="0.9" />
                          <circle cx="20" cy="16" r="3.5" fill="#EA580C" opacity="0.9" />
                          <rect x="22" y="10" width="8" height="6" rx="1" fill="white" />
                        </svg>
                        <div className="absolute -top-1 -right-1 bg-[#14532D] text-white text-[9px] font-bold px-1 py-0.5 rounded">VISA</div>
                      </div>
                    )}
                    <span className={cn("text-xs font-semibold leading-none", isActive ? "text-[#14532D]" : "text-slate-600")}>
                      {cfg.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {step === "form" && (
              <form onSubmit={submit} className="space-y-5">
                {isProOffer && (
                  <div>
                    <span className="mb-2 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      M뿯½thode de paiement
                    </span>
                  </div>
                )}

                <div className="relative">
                  <button
                    ref={countryPopoverRef}
                    type="button"
                    onClick={() => setCountryPopoverOpen((o) => !o)}
                    aria-expanded={countryPopoverOpen}
                    aria-haspopup="listbox"
                    className="shrink-0 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none transition-colors focus:ring-2 focus:ring-[#14532D]/20 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      {COUNTRIES.find((c) => c.iso === countryIso)?.flag ?? "붿뿯붿붿뿯붿"}
                      <span className="truncate">{COUNTRIES.find((c) => c.iso === countryIso)?.name ?? "Mali"}</span>
                    </span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200", countryPopoverOpen && "rotate-180")} />
                  </button>
                  {countryPopoverOpen && (
                    <div className="absolute z-50 mt-1.5 w-full rounded-xl border border-slate-200/80 bg-white p-1 shadow-lg shadow-slate-900/10 animate-in fade-in slide-in-from-top-2 duration-200" role="listbox" aria-label="Pays / indicatif">
                      {COUNTRIES.map((ct) => (
                        <button
                          key={ct.iso}
                          type="button"
                          role="option"
                          aria-selected={countryIso === ct.iso}
                          onClick={() => {
                            setCountryIso(ct.iso);
                            setCountryPopoverOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors focus:bg-[#14532D]/10 focus:text-[#14532D]"
                        >
                          <span className="shrink-0">{ct.flag}</span>
                          <span className="text-slate-600">{ct.name}</span>
                          {countryIso === ct.iso && (
                            <span className="shrink-0 text-[#14532D]">
                              <Check className="h-4 w-4" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {provider === "card" ? (
                  <div className="space-y-3">
                    <span className="agro-label">Num뿯½ro de carte</span>
                    <div className="agro-input flex items-center !overflow-hidden !p-0">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) =>
                          setCardNumber(
                            e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 16)
                              .replace(/(.{4})/g, "$1 "),
                          )
                        }
                        className="agro-input-bare h-full flex-1 px-3 text-sm focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D] transition-all"
                        placeholder="0000 0000 0000 0000"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="agro-label">Expiration (MM/YY)</span>
                        <div className="agro-input flex items-center !overflow-hidden !p-0">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) =>
                              setCardExpiry(
                                e.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 4)
                                  .replace(/^(\d{2})(\d)/, "$1/$2"),
                              )
                            }
                            className="agro-input-bare h-full flex-1 px-3 text-sm focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D] transition-all"
                            placeholder="MM/YY"
                          />
                        </div>
                      </div>
                      <div>
                        <span className="agro-label">CVC</span>
                        <div className="agro-input flex items-center !overflow-hidden !p-0">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardCvc}
                            onChange={(e) =>
                              setCardCvc(e.target.value.replace(/\D/g, "").slice(0, 4))
                            }
                            className="agro-input-bare h-full flex-1 px-3 text-sm focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D] transition-all"
                            placeholder="123"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="agro-label">Num뿯½ro {PROVIDER_LABELS[provider]}</span>
                    <div className="agro-input flex items-center !overflow-hidden !p-0">
                      <span className="flex h-full shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-500">
                        {country.dial}
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={msisdnLocal}
                        onChange={(e) =>
                          setMsisdnLocal(
                            e.target.value
                              .replace(/^\+?\d{1,4}\s*/i, "")
                              .replace(/\D/g, "")
                              .slice(0, 12),
                          )
                        }
                        className="agro-input-bare h-full flex-1 px-3 text-sm focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D] transition-all"
                        placeholder={country.dial + " 70 00 00 00"}
                        minLength={country.nationalLen === 0 ? 7 : country.nationalLen}
                      />
                    </div>
                  </>
                )}

                <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-[11px] leading-snug text-slate-600">
                  {provider === "card" ? (
                    <>Paiement s뿯½curis뿯½ par carte bancaire. Le statut Pro s'active uniquement apr뿯½s confirmation du paiement.</>
                  ) : (
                    <>Paiement s뿯½curis뿯½ Mobile Money. Le statut Pro s'active uniquement apr뿯½s confirmation du paiement.</>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={step !== "form"}
                  className={cn(
                    "flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-transparent text-sm font-semibold tracking-wide text-white transition-all duration-200 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed",
                    "bg-gradient-to-r from-[#EA580C] to-[#C2410C] hover:from-[#C2410C] hover:to-[#B45309] shadow-md",
                    isProOffer ? "" : "bg-emerald-700",
                  )}
                >
                  <Lock className="h-5 w-5" />
                  {isProOffer ? (
                    <>
                      Passer en Pro <span className="font-semibold text-white/90">뿯½</span> <span className="font-semibold">{formatFCFA(displayPrice)}</span>
                    </>
                  ) : (
                    <>Payer {formatFCFA(displayPrice)}</>
                  )}
                </button>
                <p className="text-[11px] text-center text-slate-500 mt-3">Paiement 100 % chiffr뿯½ et s뿯½curis뿯½ — Activation imm뿯½diate</p>
              </form>
            )}

            {step === "pending" && (
              <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 text-center shadow-sm">
                <Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin text-[#14532D]" />
                <p className="text-sm font-semibold text-slate-900">Traitement du paiement…</p>
                <p className="mt-1 text-[11px] text-slate-500">Validez la demande sur votre t뿯½l뿯½phone. V뿯½rification s뿯½curis뿯½e en cours.</p>
              </div>
            )}

            {step === "done" && (
              <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 text-center shadow-sm">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#14532D]/10 text-[#14532D]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-slate-900">Paiement confirm뿯½ !</p>
                <p className="mt-1 text-[11px] text-slate-500">L'option est active imm뿯½diatement.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
