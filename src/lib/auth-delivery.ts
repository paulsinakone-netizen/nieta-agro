/**
 * Livraison des e-mails / OTP d'authentification (prod vs local).
 *
 * Production (Resend) : secrets UNIQUEMENT dans Supabase Dashboard
 *   Authentication → SMTP → host smtp.resend.com, user resend, pass RESEND_API_KEY
 * Twilio SMS : Authentication → Phone → Twilio (SID, token, messaging service)
 *
 * VITE_AUTH_DELIVERY = smtp | resend | twilio
 * En production, le défaut est `resend` (e-mails Gmail fiables).
 * Le flux e-mail + mot de passe (Sprint 1) reste le canal d'inscription.
 */
import { supabase } from "@/integrations/supabase/client";

export type AuthDeliveryChannel = "smtp" | "resend" | "twilio";

const DEFAULT_ADMIN_EMAIL = "admin@nieta-agromarket.ml";

export function getAuthDeliveryChannel(): AuthDeliveryChannel {
  const raw = String(
    import.meta.env.VITE_AUTH_DELIVERY ?? (import.meta.env.PROD ? "resend" : "smtp"),
  ).toLowerCase();
  if (raw === "resend" || raw === "twilio") return raw;
  return "smtp";
}

/** URL de retour après confirmation e-mail (Resend / SMTP Supabase). */
export function getAuthEmailRedirectTo(
  origin = typeof window !== "undefined" ? window.location.origin : "",
): string {
  const site = String(import.meta.env.VITE_AUTH_SITE_URL ?? "").replace(/\/$/, "");
  return `${site || origin}/auth`;
}

/** E-mail du compte administrateur dédié (accès /admin). */
export function getDedicatedAdminEmail(): string {
  return String(import.meta.env.VITE_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

export function isDedicatedAdminEmail(email: string | null | undefined): boolean {
  const expected = getDedicatedAdminEmail();
  if (!expected || !email) return false;
  return email.trim().toLowerCase() === expected;
}

export function usesPhoneOtp(): boolean {
  return getAuthDeliveryChannel() === "twilio";
}

/**
 * OTP SMS Twilio via le provider Phone de Supabase.
 * Appelé depuis le formulaire d'inscription si VITE_AUTH_DELIVERY=twilio.
 */
export async function requestPhoneOtp(phoneE164: string) {
  return supabase.auth.signInWithOtp({
    phone: phoneE164,
    options: { channel: "sms" },
  });
}
