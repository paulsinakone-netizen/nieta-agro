import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { getDemoSession, isDemoAuthenticated, requiresRealSupabaseAuth } from "@/lib/demo-auth";

function demoUserPayload() {
  const demo = getDemoSession()!;
  return {
    user: {
      id: demo.id,
      email: demo.email,
      user_metadata: { nom: demo.nom, role: demo.role, demo: true },
      app_metadata: {},
      aud: "authenticated",
      created_at: new Date(demo.createdAt).toISOString(),
    },
    isDemo: true as const,
  };
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const pathname = location.pathname;
    const strictAuth = requiresRealSupabaseAuth(pathname);

    try {
      const { data, error } = await supabase.auth.getUser();
      if (!error && data.user) {
        return { user: data.user, isDemo: false as const };
      }
    } catch {
      /* réseau / Supabase HS → fallback démo ci-dessous si route autorisée */
    }

    if (strictAuth) {
      const redirectTarget = `${location.pathname}${location.searchStr ?? ""}`;
      throw redirect({ to: "/auth", search: { redirect: redirectTarget } });
    }

    if (isDemoAuthenticated()) {
      return demoUserPayload();
    }

    const redirectTarget = `${location.pathname}${location.searchStr ?? ""}`;
    throw redirect({ to: "/auth", search: { redirect: redirectTarget } });
  },
  component: () => <Outlet />,
});
