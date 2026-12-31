import { createFileRoute } from "@tanstack/react-router";

const STATIC = [
  "/",
  "/catalogue",
  "/categories",
  "/vendre",
  "/faq",
  "/contact",
  "/a-propos",
  "/cgv",
  "/confidentialite",
  "/cookies",
  "/remboursement",
  "/mentions-legales",
  "/centre-ia",
  "/prompts",
  "/outils-ia",
  "/actualites",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { supabasePublic: db } = await import("@/integrations/supabase/client.server");
        // Les démos et les produits tiers non vendables ne sont pas proposés à l'indexation.
        const [cats, products, guides] = await Promise.all([
          db.from("categories").select("slug"),
          db
            .from("products")
            .select("slug, seller_id")
            .eq("status", "approved")
            .eq("is_demo", false)
            .is("seller_id", null)
            .order("id")
            .limit(1000),
          db.from("guides").select("slug").eq("is_published", true).order("id").limit(1000),
        ]);
        for (const r of [cats, products, guides]) if (r.error) throw r.error;
        const paths = [
          ...STATIC,
          ...(cats.data ?? []).map((c) => `/categories/${c.slug}`),
          ...(products.data ?? []).map((p) => `/produit/${p.slug}`),
          ...(guides.data?.length ? ["/guides"] : []),
          ...(guides.data ?? []).map((g) => `/guides/${g.slug}`),
        ];
        const origin = new URL(request.url).origin;
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${origin}${p}</loc></url>`).join("\n")}\n</urlset>\n`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
      },
    },
  },
});
