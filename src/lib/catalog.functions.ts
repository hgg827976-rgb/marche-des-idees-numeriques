import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { mediaUrl, parseEbook } from "./ebook";
import { parseFaqJson, parseLinksJson } from "./ai-studio.types";

const CARD =
  "id, slug, title, short_description, price_cents, format, is_demo, is_featured, seller_id, published_at, cover_path, categories!inner(slug, name)";
export const PAGE_SIZE = 12;

export interface ProductCard {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  priceCents: number;
  format: string;
  isDemo: boolean;
  purchasable: boolean;
  categorySlug: string;
  categoryName: string;
  coverUrl: string | null;
}
interface Row {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  price_cents: number;
  format: string;
  is_demo: boolean;
  seller_id: string | null;
  cover_path: string | null;
  categories: { slug: string; name: string };
}
const toCard = (r: Row): ProductCard => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  shortDescription: r.short_description,
  priceCents: r.price_cents,
  format: r.format,
  isDemo: r.is_demo,
  // Les ventes de produits tiers restent fermées au MVP (contrôlé aussi en base).
  purchasable: r.seller_id === null,
  categorySlug: r.categories.slug,
  categoryName: r.categories.name,
  coverUrl: mediaUrl(r.id, "cover", r.cover_path),
});
/** Adresse complète du site, derrière le proxy de l'aperçu comme sur le site publié. */
function publicOrigin(): string {
  const req = getRequest();
  const url = new URL(req.url);
  const sandboxHost = url.hostname === "localhost" ? req.headers.get("x-forwarded-host") : null;
  return sandboxHost ? `https://${sandboxHost}` : url.origin;
}
const db = async () => (await import("@/integrations/supabase/client.server")).supabasePublic;

export const getCategories = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db())
    .from("categories")
    .select("id, slug, name, description")
    .order("sort_order");
  if (error) throw error;
  return data;
});

export const listProducts = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        q: z.string().max(200).default(""),
        category: z.string().default(""),
        format: z.string().default(""),
        max: z.number().default(0),
        sort: z.string().default("recent"),
        page: z.number().int().default(1),
        featured: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data: f }) => {
    const page = Math.min(Math.max(1, f.page), 500);
    let query = (await db()).from("products").select(CARD, { count: "exact" }).eq("status", "approved");
    const q = f.q.replace(/[%,()"\\*:]/g, " ").trim();
    for (const word of q.split(/\s+/).filter(Boolean).slice(0, 6))
      query = query.or(`title.ilike.%${word}%,short_description.ilike.%${word}%,format.ilike.%${word}%`);
    if (f.category) query = query.eq("categories.slug", f.category);
    if (f.format) query = query.eq("format", f.format);
    if (f.max > 0) query = query.lte("price_cents", Math.round(f.max * 100));
    if (f.featured) query = query.eq("is_featured", true);
    if (f.sort === "prix-asc") query = query.order("price_cents");
    else if (f.sort === "prix-desc") query = query.order("price_cents", { ascending: false });
    else if (f.sort === "titre") query = query.order("title");
    else query = query.order("published_at", { ascending: false });
    const from = (page - 1) * PAGE_SIZE;
    const { data, error, count } = await query.order("id").range(from, from + PAGE_SIZE - 1);
    if (error?.code === "PGRST103") return { items: [] as ProductCard[], total: 0 };
    if (error) throw error;
    return { items: data.map(toCard), total: count ?? 0 };
  });

export const listFormats = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db()).from("products").select("format").eq("status", "approved").limit(1000);
  if (error) throw error;
  return [...new Set(data.map((r) => r.format))].sort();
});

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const client = await db();
    const { data: r, error } = await client
      .from("products")
      .select(`${CARD}, description, highlights, ebook, preview_path, sellers(display_name)`)
      .eq("slug", data.slug)
      .eq("status", "approved")
      .maybeSingle();
    if (error) throw error;
    if (!r) return null;
    const { data: related } = await client
      .from("products")
      .select(CARD)
      .eq("status", "approved")
      .eq("categories.slug", r.categories.slug)
      .neq("id", r.id)
      .order("id")
      .limit(4);
    return {
      ...toCard(r),
      description: r.description,
      highlights: r.highlights,
      ebook: r.categories.slug === "ebooks-guides" ? parseEbook(r.ebook) : null,
      previewUrl: mediaUrl(r.id, "preview", r.preview_path),
      origin: publicOrigin(),
      sellerName: r.sellers?.display_name ?? null,
      related: (related ?? []).map(toCard),
    };
  });

export const getProductsByIds = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ ids: z.array(z.uuid()).max(50) }).parse(d))
  .handler(async ({ data }) => {
    if (data.ids.length === 0) return [];
    const { data: rows, error } = await (await db())
      .from("products")
      .select(CARD)
      .eq("status", "approved")
      .in("id", data.ids);
    if (error) throw error;
    return rows.map(toCard);
  });

export const getSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db()).from("platform_settings").select("key, value");
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<string, string>;
});

export const listGuides = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db())
    .from("guides")
    .select("slug, title, excerpt, published_at")
    .order("published_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
});

export const getGuide = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { data: g, error } = await (await db())
      .from("guides")
      .select("slug, title, excerpt, body, published_at, updated_at, meta_title, meta_description, cover_image_url, cover_image_alt, faq, internal_links")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw error;
    if (!g) return null;
    const origin = publicOrigin();
    return {
      ...g,
      faq: parseFaqJson(g.faq),
      internal_links: parseLinksJson(g.internal_links),
      canonical: `${origin}/guides/${g.slug}`,
    };
  });
