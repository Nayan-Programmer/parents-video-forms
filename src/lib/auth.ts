import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSessionClient } from "./supabase/server";

/** The signed-in admin, or null. Asks Supabase Auth each request rather than trusting the cookie. */
export const getAdmin = cache(async () => {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: row } = await supabase
    .from("admins")
    .select("full_name, is_active")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!row?.is_active) return null;

  return { supabase, id: data.user.id, name: row.full_name as string, email: data.user.email ?? "" };
});

/** Guards every admin page and action. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
