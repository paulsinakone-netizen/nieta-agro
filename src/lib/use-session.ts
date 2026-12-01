import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDemoAuthenticated } from "@/lib/demo-auth";

/** Retourne true/false une fois la session connue, null pendant le chargement. */
export function useIsAuthenticated(): boolean | null {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setAuthed(!!data.session || isDemoAuthenticated());
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setAuthed(!!session || isDemoAuthenticated());
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return authed;
}
