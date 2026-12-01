import { supabase } from "@/integrations/supabase/client";
import { isDedicatedAdminEmail } from "@/lib/auth-delivery";

export type StaffRole = "admin" | "moderator";

/**
 * Gardien de session Admin :
 * 1. e-mail dédié (VITE_ADMIN_EMAIL) → rôle admin
 * 2. sinon table `user_roles` (admin | moderator)
 */
export async function resolveStaffRole(user: {
  id: string;
  email?: string | null;
}): Promise<StaffRole | null> {
  if (isDedicatedAdminEmail(user.email)) {
    return "admin";
  }

  const { data: roles, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .in("role", ["admin", "moderator"]);

  if (error) return null;

  const staffRole = (roles ?? []).find((r) => r.role === "admin" || r.role === "moderator")
    ?.role as StaffRole | undefined;

  return staffRole ?? null;
}

export async function isAdminSession(user: {
  id: string;
  email?: string | null;
}): Promise<boolean> {
  const role = await resolveStaffRole(user);
  return role === "admin";
}
