import { createFileRoute } from "@tanstack/react-router";

// Route dynamique : l'adresse du sitemap suit automatiquement le domaine utilisé.
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(
          `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /compte\nDisallow: /vendeur\nDisallow: /api/\n\nSitemap: ${new URL(request.url).origin}/sitemap.xml\n`,
          { headers: { "Content-Type": "text/plain; charset=utf-8" } },
        ),
    },
  },
});
