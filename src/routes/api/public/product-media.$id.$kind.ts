import { createFileRoute } from "@tanstack/react-router";

const missing = () => new Response("Introuvable", { status: 404, headers: { "Cache-Control": "no-store" } });

/** Couvertures et extraits : uniquement ceux des produits en ligne. Les brouillons restent privés. */
export const Route = createFileRoute("/api/public/product-media/$id/$kind")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f-]{36}$/i.test(params.id) || (params.kind !== "cover" && params.kind !== "preview")) return missing();
        const { supabasePublic, supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: p, error } = await supabasePublic.from("products").select("slug, cover_path, preview_path").eq("id", params.id).eq("status", "approved").maybeSingle();
        const path = params.kind === "cover" ? p?.cover_path : p?.preview_path;
        if (error || !p || !path) return missing();
        const file = await supabaseAdmin.storage.from("product-media").download(path);
        if (file.error) {
          console.error("[product-media]", file.error.message);
          return missing();
        }
        return new Response(file.data.stream(), {
          headers: {
            "Content-Type": params.kind === "cover" ? "image/jpeg" : "application/pdf",
            "Content-Disposition": params.kind === "cover" ? "inline" : `inline; filename="extrait-${p.slug}.pdf"`,
            "Cache-Control": "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
