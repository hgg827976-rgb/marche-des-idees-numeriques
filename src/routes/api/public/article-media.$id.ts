import { createFileRoute } from "@tanstack/react-router";

const missing = () => new Response("Introuvable", { status: 404, headers: { "Cache-Control": "no-store" } });

/** Image d'un article en ligne uniquement : celles des brouillons restent privées. */
export const Route = createFileRoute("/api/public/article-media/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        if (!/^[0-9a-f-]{36}$/i.test(params.id)) return missing();
        const { supabasePublic, supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: g, error } = await supabasePublic.from("guides").select("cover_path").eq("id", params.id).eq("is_published", true).maybeSingle();
        if (error || !g?.cover_path) return missing();
        const small = new URL(request.url).searchParams.get("w") === "800";
        const path = small ? g.cover_path.replace(/\.(webp|jpg)$/, "-800.$1") : g.cover_path;
        const file = await supabaseAdmin.storage.from("article-media").download(path);
        if (file.error) {
          console.error("[article-media]", file.error.message);
          return missing();
        }
        return new Response(file.data.stream(), {
          headers: { "Content-Type": path.endsWith(".webp") ? "image/webp" : "image/jpeg", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
        });
      },
    },
  },
});
