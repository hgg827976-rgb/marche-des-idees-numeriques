import { createFileRoute } from "@tanstack/react-router";
import { NEWS_PATH, articlePath, topicPath } from "@/lib/articles";
import { getSeoOverrides } from "@/lib/news.functions";
import { siteUrl } from "@/lib/seo";

const STATIC = ["/", "/catalogue", "/categories", "/generateur-cv", "/vendre", "/faq", "/contact", "/a-propos", "/cgv", "/confidentialite", "/cookies", "/remboursement", "/mentions-legales"];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { supabasePublic: db } = await import("@/integrations/supabase/client.server");
        // Les démos et les produits tiers non vendables ne sont pas proposés à l'indexation.
        const [cats, products, guides, topics, overrides] = await Promise.all([
          db.from("categories").select("slug"),
          db.from("products").select("slug").eq("status", "approved").eq("is_demo", false).order("id").limit(1000),
          db.from("guides").select("slug, section, content_updated_at, topic_id").eq("is_published", true).eq("noindex", false).order("id").limit(1000),
          db.from("news_topics").select("id, slug"),
          getSeoOverrides(),
        ]);
        const news = (guides.data ?? []).filter((g) => g.section === "actualite");
        const tips = (guides.data ?? []).filter((g) => g.section === "guide");
        const used = new Set(news.map((g) => g.topic_id));
        for (const r of [cats, products, guides, topics]) if (r.error) throw r.error;
        const paths: (string | [string, string])[] = [
          ...STATIC,
          ...(cats.data ?? []).map((c) => `/categories/${c.slug}`),
          ...(products.data ?? []).map((p) => `/produit/${p.slug}`),
          ...(tips.length ? ["/guides"] : []),
          ...(news.length ? [NEWS_PATH] : []),
          // Un thème sans article n’est pas proposé à l’indexation.
          ...(topics.data ?? []).filter((t) => used.has(t.id)).map((t) => topicPath(t.slug)),
          ...(guides.data ?? []).map((g): [string, string] => [articlePath(g.section, g.slug), g.content_updated_at]),
        ];
        const entry = (p: string | [string, string]) =>
          typeof p === "string"
            ? `  <url><loc>${siteUrl(p)}</loc></url>`
            : `  <url><loc>${siteUrl(p[0])}</loc><lastmod>${new Date(p[1]).toISOString()}</lastmod></url>`;
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.filter((p) => !overrides[typeof p === "string" ? p : p[0]]?.noindex).map(entry).join("\n")}\n</urlset>\n`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
      },
    },
  },
});
