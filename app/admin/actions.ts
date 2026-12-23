"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { roundMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES } from "@/lib/types";

export type ActionState = { ok: boolean; error?: string; id?: string };

const fail = (error: string): ActionState => ({ ok: false, error });
const flat = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ");

const revalidateStore = () => {
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
};

const splitList = (raw: string) => raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
const numberField = z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number());
const optionalNumber = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().nullable());
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "color hex inválido");
const slug = z.string().regex(/^[a-z0-9-]+$/, "solo minúsculas, números y guiones");

// ---------------------------------------------------------------- auth
const credentialsSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1) });

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const credentials = credentialsSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!credentials.success) return fail("Escribe tu correo y tu contraseña");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(credentials.data);
  if (error?.code === "invalid_credentials") return fail("Correo o contraseña incorrectos");
  if (error?.status === 429) return fail("Demasiados intentos. Espera unos minutos y vuelve a probar.");
  if (error) return fail("No se pudo iniciar sesión. Inténtalo de nuevo.");
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- products
const productSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().min(1).max(80),
  gender: z.enum(["women", "men", "unisex"]),
  category_id: z.string().min(1),
  icon_kind: z.string().min(1),
  price: numberField.pipe(z.number().min(0)).transform(roundMoney),
  was: optionalNumber.pipe(z.number().min(0).nullable()).transform((v) => (v == null ? null : roundMoney(v))),
  tone: hex,
  badge: z.string().trim().max(20).transform((v) => v || null),
  colors: z.string().transform(splitList).pipe(z.array(hex).max(12)),
  sizes: z.string().transform(splitList).pipe(z.array(z.string().max(12)).max(20)),
  rating: numberField.pipe(z.number().min(0).max(5)),
  reviews: numberField.pipe(z.number().int().min(0)),
  stock: numberField.pipe(z.number().int().min(0)),
  description: z.string().trim().max(1000),
  active: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function saveProduct(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(flat(parsed.error));
  const supabase = await createClient();
  const query = id
    ? supabase.from("products").update(parsed.data).eq("id", id).select("id").single()
    : supabase.from("products").insert(parsed.data).select("id").single();
  const { data, error } = await query;
  if (error) return fail(error.code === "23505" ? "Ya existe un producto con ese SKU" : error.message);
  revalidateStore();
  if (!id) redirect(`/admin/productos/${data.id}?created=1`);
  return { ok: true, id: data.id };
}

export async function toggleProductActive(id: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ active }).eq("id", id);
  if (error) return fail(error.message);
  revalidateStore();
  return { ok: true };
}

export async function duplicateProduct(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: src, error } = await supabase.from("products").select("*").eq("id", id).single();
  if (error || !src) return fail(error?.message ?? "No encontrado");
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = src;
  void _id; void _c; void _u;
  const copy = { ...rest, sku: `${src.sku}-COPIA-${Date.now().toString().slice(-4)}`, name: `${src.name} (copia)`, active: false };
  const { data, error: insErr } = await supabase.from("products").insert(copy).select("id").single();
  if (insErr) return fail(insErr.message);
  revalidateStore();
  redirect(`/admin/productos/${data.id}`);
}

async function removeProductImages(supabase: Awaited<ReturnType<typeof createClient>>, productIds: string[]) {
  if (productIds.length === 0) return;
  const { data: images } = await supabase.from("product_images").select("storage_path").in("product_id", productIds);
  if (images && images.length) await supabase.storage.from("products").remove(images.map((i) => i.storage_path));
}

export async function deleteProduct(id: string): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createClient();
  await removeProductImages(supabase, [id]);
  const { error, count } = await supabase.from("products").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(error.message);
  if (!count) return fail("No se encontró el producto o no tienes permisos para borrarlo.");
  revalidateStore();
  return { ok: true };
}

const MAX_PRODUCT_IMAGES = 3;

export async function registerProductImage(productId: string, storagePath: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId);
  if ((count ?? 0) >= MAX_PRODUCT_IMAGES) {
    await supabase.storage.from("products").remove([storagePath]);
    return fail(`Máximo ${MAX_PRODUCT_IMAGES} imágenes por producto.`);
  }
  const { data, error } = await supabase
    .from("product_images")
    .insert({ product_id: productId, storage_path: storagePath, sort_order: count ?? 0 })
    .select("id, storage_path, sort_order")
    .single();
  if (error) return fail(error.message);
  revalidateStore();
  return { ok: true, image: data };
}

export async function deleteProductImage(imageId: string, storagePath: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.storage.from("products").remove([storagePath]);
  const { error } = await supabase.from("product_images").delete().eq("id", imageId);
  if (error) return fail(error.message);
  revalidateStore();
  return { ok: true };
}

export async function reorderProductImages(orderedIds: string[]) {
  await requireAdmin();
  const supabase = await createClient();
  const results = await Promise.all(orderedIds.map((id, i) => supabase.from("product_images").update({ sort_order: i }).eq("id", id)));
  const err = results.find((r) => r.error)?.error;
  if (err) return fail(err.message);
  revalidateStore();
  return { ok: true };
}

// ---------------------------------------------------------------- categories
const categorySchema = z.object({
  id: slug,
  label: z.string().trim().min(2).max(60),
  icon_kind: z.string().min(1),
  active: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export async function saveCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const original = String(formData.get("original_id") ?? "");
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(flat(parsed.error));
  const supabase = await createClient();
  if (original) {
    const { error } = await supabase.from("categories").update(parsed.data).eq("id", original);
    if (error) return fail(error.message);
  } else {
    const { count } = await supabase.from("categories").select("id", { count: "exact", head: true });
    const { error } = await supabase.from("categories").insert({ ...parsed.data, sort_order: count ?? 0 });
    if (error) return fail(error.code === "23505" ? "Ya existe una categoría con ese id" : error.message);
  }
  revalidateStore();
  return { ok: true };
}

export async function moveCategory(id: string, direction: -1 | 1) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: list } = await supabase.from("categories").select("id, sort_order").order("sort_order");
  if (!list) return fail("Sin categorías");
  const idx = list.findIndex((c) => c.id === id);
  const swap = idx + direction;
  if (idx < 0 || swap < 0 || swap >= list.length) return { ok: true };
  const reordered = list.slice();
  [reordered[idx], reordered[swap]] = [reordered[swap], reordered[idx]];
  await Promise.all(reordered.map((c, i) => supabase.from("categories").update({ sort_order: i }).eq("id", c.id)));
  revalidateStore();
  return { ok: true };
}

export type DeleteCategoryOptions = { moveTo?: string | null; deleteProducts?: boolean };

export async function deleteCategory(id: string, options: DeleteCategoryOptions = {}): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: products, error: listError } = await supabase.from("products").select("id").eq("category_id", id);
  if (listError) return fail(listError.message);
  const productIds = (products ?? []).map((p) => p.id);

  if (productIds.length > 0) {
    if (options.deleteProducts) {
      await removeProductImages(supabase, productIds);
      const { error } = await supabase.from("products").delete().eq("category_id", id);
      if (error) return fail(error.message);
    } else if (options.moveTo && options.moveTo !== id) {
      const { error } = await supabase.from("products").update({ category_id: options.moveTo }).eq("category_id", id);
      if (error) return fail(error.message);
    } else {
      return fail(`La categoría tiene ${productIds.length} producto(s). Elige a dónde moverlos o bórralos también.`);
    }
  }

  const { error, count } = await supabase.from("categories").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(error.message);
  if (!count) return fail("No se encontró la categoría o no tienes permisos para borrarla.");
  revalidateStore();
  return { ok: true };
}

// ---------------------------------------------------------------- promos
const promoSchema = z.object({
  id: slug,
  title: z.string().trim().min(2).max(60),
  subtitle: z.string().trim().max(80).transform((v) => v || null),
  bg: hex,
  fg: hex,
  icon_kind: z.string().transform((v) => v || null),
  bolts: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  grid_position: numberField.pipe(z.number().int().min(0).max(200)),
  active: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

const DEFAULT_BOLTS = [
  { color: "#BA2454", style: { width: 54, top: 18, left: 24, transform: "rotate(-8deg)" } },
  { color: "#FFC93C", style: { width: 42, top: 90, left: 70, transform: "rotate(12deg)" } },
  { color: "#FFC93C", style: { width: 60, top: 30, right: 110, transform: "rotate(6deg)" } },
  { color: "#BA2454", style: { width: 34, bottom: 24, right: 60, transform: "rotate(-14deg)" } },
];

export async function savePromo(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const original = String(formData.get("original_id") ?? "");
  const parsed = promoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(flat(parsed.error));
  const { bolts, ...rest } = parsed.data;
  const row = { ...rest, bolts: bolts ? DEFAULT_BOLTS : null };
  const supabase = await createClient();
  const { error } = original
    ? await supabase.from("promos").update(row).eq("id", original)
    : await supabase.from("promos").insert(row);
  if (error) return fail(error.code === "23505" ? "Ya existe una promo con ese id" : error.message);
  revalidateStore();
  if (!original) redirect("/admin/promos");
  return { ok: true };
}

export async function deletePromo(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("promos").delete().eq("id", id);
  if (error) return fail(error.message);
  revalidateStore();
  redirect("/admin/promos");
}

// ---------------------------------------------------------------- orders
export async function updateOrderStatus(id: string, status: string) {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) return fail("Estado inválido");
  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ status }).eq("id", id);
  if (error) return fail(error.message);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function deleteOrder(id: string, restock: boolean): Promise<ActionState> {
  await requireAdmin();
  const supabase = await createClient();
  if (restock) {
    const { data: items, error } = await supabase.from("order_items").select("product_id, qty").eq("order_id", id);
    if (error) return fail(error.message);
    for (const it of items ?? []) {
      if (!it.product_id) continue;
      const { data: product } = await supabase.from("products").select("stock").eq("id", it.product_id).maybeSingle();
      if (product) await supabase.from("products").update({ stock: product.stock + it.qty }).eq("id", it.product_id);
    }
  }
  const { error, count } = await supabase.from("orders").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(error.message);
  if (!count) return fail("No se encontró el pedido o no tienes permisos para borrarlo.");
  revalidateStore();
  return { ok: true };
}

// ---------------------------------------------------------------- settings
const settingsSchema = z.object({
  store_name: z.string().trim().min(1).max(60),
  whatsapp_number: z.string().trim().regex(/^\d{8,15}$/, "solo dígitos con código de país, ej. 56912345678"),
  shipping_cost: numberField.pipe(z.number().min(0)).transform(roundMoney),
  free_shipping_from: numberField.pipe(z.number().min(0)).transform(roundMoney),
});

export async function saveSettings(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(flat(parsed.error));
  const supabase = await createClient();
  const rows = Object.entries(parsed.data).map(([key, value]) => ({ key, value: String(value) }));
  const { error } = await supabase.from("settings").upsert(rows);
  if (error) return fail(error.message);
  revalidateStore();
  return { ok: true };
}
