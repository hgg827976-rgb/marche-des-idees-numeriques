import { createFileRoute } from "@tanstack/react-router";
import { siteUrl } from "@/lib/seo";

const STATIC = ["/", "/catalogue", "/categories", "/generateur-cv", "/vendre", "/faq", "/contact", "/a-propos", "/cgv", "/confidentialite", "/cookies", "/remboursement", "/mentions-legales"];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { supabasePublic: db } = await import("@/integrations/supabase/client.server");
        // Les démos et les produits tiers non vendables ne sont pas proposés à l'indexation.
        const [cats, products, guides] = await Promise.all([
          db.from("categories").select("slug"),
          db.from("products").select("slug").eq("status", "approved").eq("is_demo", false).order("id").limit(1000),
          db.from("guides").select("slug, updated_at").eq("is_published", true).order("id").limit(1000),
        ]);
        for (const r of [cats, products, guides]) if (r.error) throw r.error;
        const paths: (string | [string, string])[] = [
          ...STATIC,
          ...(cats.data ?? []).map((c) => `/categories/${c.slug}`),
          ...(products.data ?? []).map((p) => `/produit/${p.slug}`),
          ...(guides.data?.length ? ["/guides"] : []),
          ...(guides.data ?? []).map((g): [string, string] => [`/guides/${g.slug}`, g.updated_at]),
        ];
        const entry = (p: string | [string, string]) =>
          typeof p === "string"
            ? `  <url><loc>${siteUrl(p)}</loc></url>`
            : `  <url><loc>${siteUrl(p[0])}</loc><lastmod>${new Date(p[1]).toISOString()}</lastmod></url>`;
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(entry).join("\n")}\n</urlset>\n`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
      },
    },
  },
});
