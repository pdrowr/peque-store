import { redirect } from "next/navigation";
import { hasSupabase } from "./supabase/env";
import { createClient } from "./supabase/server";

export type AdminUser = { id: string; email: string; role: "admin" | "customer" };

export async function getAdminUser(): Promise<AdminUser | null> {
  if (!hasSupabase()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return { id: data.user.id, email: data.user.email ?? "", role: (profile?.role as AdminUser["role"]) ?? "customer" };
}

export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/admin/login?error=forbidden");
  return user;
}
