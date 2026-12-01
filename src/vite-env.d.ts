/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_DATA_SOURCE?: string;
  readonly VITE_AUTH_DELIVERY?: string;
  readonly VITE_AUTH_SITE_URL?: string;
  readonly VITE_ADMIN_EMAIL?: string;
  readonly VITE_RESEND_FROM?: string;
  readonly VITE_SUPPORT_WHATSAPP?: string;
}
