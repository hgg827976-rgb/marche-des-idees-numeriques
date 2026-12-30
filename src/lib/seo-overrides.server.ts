import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { topicPath } from "./articles";
import type { SeoOverride } from "./seo";

export async function getSeoOverridesFrom(client: SupabaseClient<Database>): Promise<Record<string, SeoOverride>> {
  const { data, error } = await client.from("seo_metadata").select("page_type, page_id, title, description, image_url, noindex").order("id").limit(1000);
  if (error) {
    console.error("[seo] métadonnées illisibles", error.code);
    return {};
  }
  const ids = (type: string) => data.filter((r) => r.page_type === type && /^[0-9a-f-]{36}$/i.test(r.page_id)).map((r) => r.page_id);
  const slugs = async (table: "categories" | "products" | "news_topics", list: string[]) =>
    list.length ? new Map(((await client.from(table).select("id, slug").in("id", list)).data ?? []).map((r) => [r.id, r.slug])) : new Map<string, string>();
  const [cats, prods, topics] = await Promise.all([slugs("categories", ids("category")), slugs("products", ids("product")), slugs("news_topics", ids("topic"))]);
  const out: Record<string, SeoOverride> = {};
  for (const r of data) {
    const slug = r.page_type === "category" ? cats.get(r.page_id) : r.page_type === "product" ? prods.get(r.page_id) : topics.get(r.page_id);
    const path = r.page_type === "page" ? r.page_id : !slug ? null : r.page_type === "category" ? `/categories/${slug}` : r.page_type === "product" ? `/produit/${slug}` : topicPath(slug);
    if (path) out[path] = { title: r.title, description: r.description, image: r.image_url, noindex: r.noindex };
  }
  return out;
}
