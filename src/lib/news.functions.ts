import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseFaqJson, parseLinksJson } from "./ai-studio.types";
import { coverOf, parseFacts, parseSources, parseTimeline, readingMinutes } from "./articles";

export const NEWS_PAGE_SIZE = 12;
const db = async () => (await import("@/integrations/supabase/client.server")).supabasePublic;
const CARD = "id, slug, title, excerpt, published_at, content_updated_at, author_name, cover_path, cover_image_url, cover_image_alt, news_topics(slug, name)";

export interface NewsCard {
  slug: string; title: string; excerpt: string; publishedAt: string | null; authorName: string;
  cover: { src: string; small: string | null } | null; coverAlt: string; topic: { slug: string; name: string } | null;
}
interface Row {
  id: string; slug: string; title: string; excerpt: string; published_at: string | null; author_name: string;
  cover_path: string | null; cover_image_url: string; cover_image_alt: string; news_topics: { slug: string; name: string } | null;
}
const toCard = (r: Row): NewsCard => ({
  slug: r.slug, title: r.title, excerpt: r.excerpt, publishedAt: r.published_at, authorName: r.author_name,
  cover: coverOf(r), coverAlt: r.cover_image_alt, topic: r.news_topics,
});

export const listTopics = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db()).from("news_topics").select("id, slug, name, description").eq("is_active", true).order("sort_order").order("id");
  if (error) throw error;
  return data;
});

export const listNews = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().max(200).default(""), topic: z.string().max(120).default(""), days: z.number().default(0), sort: z.string().default(""), page: z.number().int().default(1), size: z.number().int().min(1).max(12).default(NEWS_PAGE_SIZE) }).parse(d))
  .handler(async ({ data: f }) => {
    const client = await db();
    let topicId = "";
    if (f.topic) {
      const t = await client.from("news_topics").select("id").eq("slug", f.topic).maybeSingle();
      if (t.error) throw t.error;
      if (!t.data) return { items: [] as NewsCard[], total: 0 };
      topicId = t.data.id;
    }
    let query = client.from("guides").select(CARD, { count: "exact" }).eq("section", "actualite").eq("is_published", true);
    for (const word of f.q.replace(/[%,()"\\*:]/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 6))
      query = query.or(`title.ilike.%${word}%,excerpt.ilike.%${word}%,primary_keyword.ilike.%${word}%`);
    if (topicId) query = query.eq("topic_id", topicId);
    if ([7, 30, 365].includes(f.days)) query = query.gte("published_at", new Date(Date.now() - f.days * 86_400_000).toISOString());
    const from = (Math.min(Math.max(1, f.page), 500) - 1) * f.size;
    const { data, error, count } = await query.order("published_at", { ascending: f.sort === "ancien" }).order("id").range(from, from + f.size - 1);
    if (error?.code === "PGRST103") return { items: [] as NewsCard[], total: 0 };
    if (error) throw error;
    return { items: data.map(toCard), total: count ?? 0 };
  });

/** Article public complet, guide ou actualité. */
export const getArticle = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string(), section: z.enum(["guide", "actualite"]) }).parse(d))
  .handler(async ({ data }) => {
    const client = await db();
    const { data: g, error } = await client
      .from("guides")
      .select(`${CARD}, topic_id, body, updated_at, meta_title, meta_description, faq, internal_links, sources, key_facts, timeline, cover_caption, cover_credit, cover_license, cover_source_url, noindex`)
      .eq("slug", data.slug).eq("section", data.section).eq("is_published", true)
      .maybeSingle();
    if (error) throw error;
    if (!g) return null;
    let related: NewsCard[] = [];
    if (data.section === "actualite") {
      const base = () => client.from("guides").select(CARD).eq("section", "actualite").eq("is_published", true).neq("id", g.id).order("published_at", { ascending: false }).order("id").limit(3);
      const same = g.topic_id ? await base().eq("topic_id", g.topic_id) : null;
      const recent = (same?.data?.length ?? 0) < 3 ? await base() : null;
      const seen = new Set<string>();
      related = [...(same?.data ?? []), ...(recent?.data ?? [])].filter((r) => !seen.has(r.slug) && seen.add(r.slug)).slice(0, 3).map(toCard);
    }
    return {
      ...toCard(g),
      body: g.body,
      updatedAt: g.content_updated_at,
      minutes: readingMinutes(`${g.excerpt} ${g.body}`),
      metaTitle: g.meta_title,
      metaDescription: g.meta_description,
      faq: parseFaqJson(g.faq),
      internalLinks: parseLinksJson(g.internal_links),
      sources: parseSources(g.sources),
      keyFacts: parseFacts(g.key_facts),
      timeline: parseTimeline(g.timeline),
      coverCaption: g.cover_caption,
      coverCredit: [g.cover_credit, g.cover_license].filter(Boolean).join(", "),
      coverSourceUrl: g.cover_source_url,
      noindex: g.noindex,
      related,
    };
  });
export type PublicArticle = NonNullable<Awaited<ReturnType<typeof getArticle>>>;
/** Métadonnées validées dans le centre SEO, rangées par adresse de page. */
export const getSeoOverrides = createServerFn({ method: "GET" }).handler(async () => (await import("./seo-overrides.server")).getSeoOverridesFrom(await db()));
