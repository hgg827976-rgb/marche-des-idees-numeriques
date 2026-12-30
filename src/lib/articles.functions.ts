import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { articleActionSchema, newsInputSchema, parseSources, similarity } from "./articles";

/** Le droit est vérifié avec le compte de l'appelant, avant toute lecture externe ou appel IA. */
const editorFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]);
type Ctx = { supabase: { rpc: (fn: "can_edit_content", args: { _user_id: string }) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string };
async function assertEditor(context: Ctx) {
  setResponseHeader("Cache-Control", "private, no-store");
  const { data, error } = await context.supabase.rpc("can_edit_content", { _user_id: context.userId });
  if (error || data !== true) throw new Error("Accès réservé à l’équipe éditoriale.");
}

export const analyzeSources = editorFn
  .inputValidator((d) => z.object({ urls: z.array(z.string().trim().min(4).max(2000)).min(1).max(6) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertEditor(context);
    const { readSource } = await import("./source-fetch.server");
    const urls = [...new Set(data.urls)];
    const out: Awaited<ReturnType<typeof readSource>>[] = [];
    // Deux pages à la fois : chaque lecture ouvre déjà plusieurs connexions.
    for (let i = 0; i < urls.length; i += 2) out.push(...(await Promise.all(urls.slice(i, i + 2).map((u) => readSource(u)))));
    return out;
  });

export interface DuplicateHit { id: string; title: string; reason: string }
export const findDuplicates = editorFn
  .inputValidator((d) => z.object({ title: z.string().max(300), keyword: z.string().max(120).default(""), urls: z.array(z.string().max(2000)).max(20).default([]), excludeId: z.uuid().nullable().default(null) }).parse(d))
  .handler(async ({ context, data }): Promise<DuplicateHit[]> => {
    await assertEditor(context);
    const { data: rows, error } = await context.supabase.from("guides").select("id, title, primary_keyword, sources").order("created_at", { ascending: false }).order("id").limit(1000);
    if (error) throw error;
    const hits: DuplicateHit[] = [];
    for (const r of rows) {
      if (r.id === data.excludeId) continue;
      const shared = parseSources(r.sources).find((s) => data.urls.includes(s.url));
      const close = Math.max(similarity(data.title, r.title), data.keyword && r.primary_keyword ? similarity(data.keyword, r.primary_keyword) * 0.9 : 0);
      if (shared) hits.push({ id: r.id, title: r.title, reason: `utilise déjà la source ${shared.domain}` });
      else if (close >= 0.5) hits.push({ id: r.id, title: r.title, reason: "traite un sujet très proche" });
    }
    return hits.slice(0, 5);
  });

export const generateNewsArticle = editorFn
  .inputValidator((d) => newsInputSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertEditor(context);
    const [{ generateNews }, { withGenerationLog }] = await Promise.all([import("./article-ai.server"), import("./ai-studio.server")]);
    return withGenerationLog(
      context.supabase,
      {
        actor_id: context.userId, provider: "gemini", model: data.model, action: "news",
        topic: (data.angle || data.sources[0]?.title || "Actualité").slice(0, 240),
        // Les liens et réglages sont conservés, jamais le texte des sites lus.
        input: { format: data.format, angle: data.angle, audience: data.audience, urls: data.sources.map((s) => s.url) },
      },
      () => generateNews(data),
    );
  });

export const articleAiAction = editorFn
  .inputValidator((d) => articleActionSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertEditor(context);
    const [{ runArticleAction }, { withGenerationLog }] = await Promise.all([import("./article-ai.server"), import("./ai-studio.server")]);
    return withGenerationLog(
      context.supabase,
      { actor_id: context.userId, guide_id: data.guideId ?? null, provider: "gemini", model: data.model, action: data.action, topic: (data.heading || data.title || data.action).slice(0, 240) },
      () => runArticleAction(data),
    );
  });

export interface FreeImage { id: string; title: string; creator: string; license: string; licenseUrl: string; pageUrl: string; thumb: string; width: number; height: number }
const openverse = z.object({
  id: z.uuid(), title: z.string().nullish(), creator: z.string().nullish(), license: z.string(), license_version: z.string().nullish(), license_url: z.string().nullish(),
  foreign_landing_url: z.string().nullish(), url: z.string(), thumbnail: z.string().nullish(), width: z.number().nullish(), height: z.number().nullish(), mature: z.boolean().nullish(),
});
const OPENVERSE = "https://api.openverse.org/v1/images/";
const FREE = /^(by|by-sa|cc0|pdm)$/;
const toImage = (r: z.infer<typeof openverse>): FreeImage => ({
  id: r.id, title: r.title?.trim() || "Sans titre", creator: r.creator?.trim() || "Auteur non indiqué",
  license: r.license === "cc0" ? "CC0" : r.license === "pdm" ? "Domaine public" : `CC ${r.license.toUpperCase()}${r.license_version ? ` ${r.license_version}` : ""}`,
  licenseUrl: r.license_url ?? "", pageUrl: r.foreign_landing_url ?? "", thumb: r.thumbnail ?? "", width: r.width ?? 0, height: r.height ?? 0,
});

export const searchFreeImages = editorFn
  .inputValidator((d) => z.object({ q: z.string().trim().min(2).max(120) }).parse(d))
  .handler(async ({ context, data }): Promise<{ items: FreeImage[]; error: string | null }> => {
    await assertEditor(context);
    const params = new URLSearchParams({ q: data.q, license: "by,by-sa,cc0,pdm", page_size: "20", mature: "false" });
    try {
      const res = await fetch(`${OPENVERSE}?${params}`, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) {
        console.error("[openverse]", res.status);
        return { items: [], error: res.status === 429 ? "La bibliothèque limite les recherches : réessayez dans quelques minutes." : "La bibliothèque d’images ne répond pas." };
      }
      const rows = z.object({ results: z.array(z.unknown()) }).parse(await res.json()).results;
      const items = rows.flatMap((r) => { const p = openverse.safeParse(r); return p.success && FREE.test(p.data.license) && !p.data.mature && (p.data.width ?? 0) >= 800 ? [toImage(p.data)] : []; });
      return { items: items.slice(0, 12), error: null };
    } catch (e) {
      console.error("[openverse]", e instanceof Error ? e.name : "erreur");
      return { items: [], error: "La bibliothèque d’images ne répond pas." };
    }
  });

/** Relit la licence à la source avant de copier l'image : le navigateur ne peut pas en déclarer une autre. */
export const importFreeImage = editorFn
  .inputValidator((d) => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<{ image: FreeImage; type: string; base64: string } | { error: string }> => {
    await assertEditor(context);
    const { guardedFetch, SourceError } = await import("./source-fetch.server");
    try {
      const res = await fetch(`${OPENVERSE}${data.id}/`, { signal: AbortSignal.timeout(12_000) });
      const info = openverse.safeParse(res.ok ? await res.json() : null);
      if (!info.success || !FREE.test(info.data.license)) return { error: "La licence de cette image n’a pas pu être confirmée." };
      const file = await guardedFetch(info.data.url, { accept: /^image\/(jpeg|png|webp)/i, maxBytes: 10 * 1024 * 1024 });
      if (file.status !== 200) return { error: "Cette image n’est plus disponible chez son hébergeur." };
      return { image: toImage(info.data), type: file.headers.get("content-type")!.split(";")[0]!, base64: Buffer.from(file.bytes).toString("base64") };
    } catch (e) {
      return { error: e instanceof SourceError ? e.message : "Cette image n’a pas pu être copiée." };
    }
  });
