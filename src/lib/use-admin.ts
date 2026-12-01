import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAdminSession } from "@/lib/staff-access";

/** Renvoie true si l'utilisateur connecté possède le rôle admin (table ou e-mail dédié). */
export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function check() {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const u = userData.user;
        if (!u) {
          if (alive) {
            setIsAdmin(false);
            setLoading(false);
          }
          return;
        }
        const admin = await isAdminSession({ id: u.id, email: u.email });
        if (!alive) return;
        setIsAdmin(admin);
      } catch {
        if (alive) setIsAdmin(false);
      } finally {
        if (alive) setLoading(false);
      }
    }
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => check());
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { isAdmin, loading };
}
