import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { DEFAULT_GEMINI_MODEL, parseLinksJson } from "./ai-studio.types";
import { auditPages, internalScore, indexable } from "./seo-audit";
import { SITE_URL } from "./seo";

const seoFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]);
type Ctx = { supabase: { rpc: (fn: "can_edit_content" | "has_role", args: never) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string };
async function allow(context: Ctx, admin = false) {
  setResponseHeader("Cache-Control", "private, no-store");
  const { data, error } = admin
    ? await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" } as never)
    : await context.supabase.rpc("can_edit_content", { _user_id: context.userId } as never);
  if (error || data !== true) throw new Error(admin ? "Accès réservé aux administrateurs." : "Accès réservé à l’équipe éditoriale.");
}
const EXTRA = ["/panier", "/auth"];
const DAY = 86_400_000;

/** État du site et dernier contrôle ; en mode automatique, un contrôle par jour au plus est enregistré. */
export const getSeoCenter = seoFn.handler(async ({ context }) => {
  await allow(context as unknown as Ctx);
  const { loadInventory } = await import("./seo-center.server");
  const db = context.supabase;
  const pages = await loadInventory(db);
  const issues = auditPages(pages, EXTRA);
  const [last, auto] = await Promise.all([
    db.from("seo_audits").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("platform_settings").select("value").eq("key", "seo_daily_audit").maybeSingle(),
  ]);
  if (auto.data?.value === "on" && (!last.data || Date.now() - Date.parse(last.data.created_at) > DAY)) {
    const { error } = await db.from("seo_audits").insert(auditRow(pages, issues, "automatique"));
    if (error) console.error("[seo] contrôle automatique non enregistré", error.code);
  }
  return { pages, issues, score: internalScore(pages, issues) };
});
function auditRow(pages: Parameters<typeof auditPages>[0], issues: ReturnType<typeof auditPages>, origin: string) {
  const codes: Record<string, number> = {};
  for (const i of issues) codes[i.code] = (codes[i.code] ?? 0) + 1;
  return { origin, pages: pages.filter(indexable).length, issues: issues.length, score: internalScore(pages, issues), details: codes };
}
export const recordSeoAudit = seoFn.handler(async ({ context }) => {
  await allow(context as unknown as Ctx);
  const { loadInventory } = await import("./seo-center.server");
  const pages = await loadInventory(context.supabase);
  const { error } = await context.supabase.from("seo_audits").insert(auditRow(pages, auditPages(pages, EXTRA), "manuel"));
  if (error) throw error;
  return { ok: true };
});

/** Demande une analyse à l'IA, une seule fois par version du contenu. */
export const suggestSeo = seoFn
  .inputValidator((d) => z.object({ path: z.string().min(1).max(300), auto: z.boolean().default(false) }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: boolean; message: string }> => {
    await allow(context as unknown as Ctx);
    const db = context.supabase;
    let mode = "manuel";
    if (data.auto) {
      mode = (await db.from("platform_settings").select("value").eq("key", "seo_automation").maybeSingle()).data?.value ?? "manuel";
      if (mode === "manuel") return { ok: true, message: "" };
    }
    const { loadInventory, pageText, askSeoAdvice } = await import("./seo-center.server");
    const { withGenerationLog } = await import("./ai-studio.server");
    const pages = await loadInventory(db);
    const page = pages.find((p) => p.path === data.path);
    if (!page) return { ok: false, message: "Cette page n’existe plus." };
    const content = await pageText(db, page);
    if (!content) return { ok: false, message: "Cette page contient trop peu de texte pour une analyse utile." };
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    const known = await db.from("seo_suggestions").select("id, status").eq("page_type", page.type).eq("page_id", page.id).eq("content_hash", hash).limit(1).maybeSingle();
    if (known.error) throw known.error;
    if (known.data) return { ok: true, message: known.data.status === "pending" ? "Une suggestion attend déjà votre avis pour ce contenu." : "Ce contenu a déjà été analysé : modifiez-le avant de relancer." };
    const res = await withGenerationLog(db, { actor_id: context.userId, guide_id: page.type === "guide" || page.type === "actualite" ? page.id : null, provider: "gemini", model: DEFAULT_GEMINI_MODEL, action: "seo", topic: page.label.slice(0, 240) }, () => askSeoAdvice(page, content, pages));
    if (!res.ok || !res.data) return { ok: false, message: res.error ?? "L’analyse n’a pas abouti." };
    let status = "pending";
    // Application automatique : seulement les champs vides d'un brouillon, jamais un texte déjà choisi.
    if (data.auto && mode === "meta_auto" && !page.live && (page.type === "guide" || page.type === "actualite")) {
      const g = await db.from("guides").select("meta_title, meta_description").eq("id", page.id).eq("is_published", false).maybeSingle();
      if (g.data && !g.data.meta_title && !g.data.meta_description) {
        const up = await db.from("guides").update({ meta_title: res.data.title, meta_description: res.data.description }).eq("id", page.id).eq("is_published", false).eq("meta_title", "").eq("meta_description", "").select("id");
        if (!up.error && up.data.length) status = "accepted";
      }
    }
    const saved = await db.from("seo_suggestions").insert({ page_type: page.type, page_id: page.id, page_path: page.path, page_label: page.label, content_hash: hash, payload: res.data as unknown as NonNullable<Json>, status, ...(status === "accepted" ? { decided_at: new Date().toISOString(), decided_by: context.userId } : {}) });
    if (saved.error) throw saved.error;
    return { ok: true, message: status === "accepted" ? "Titre et description SEO remplis automatiquement sur ce brouillon." : "Suggestion SEO prête : elle attend votre avis." };
  });

/** Applique ce que l'éditeur a relu, puis associe les mots-clés à la page. */
export const acceptSeo = seoFn
  .inputValidator((d) =>
    z.object({
      id: z.uuid(), title: z.string().trim().min(3).max(75), description: z.string().trim().min(20).max(170),
      primaryKeyword: z.string().trim().max(100), secondaryKeywords: z.array(z.string().trim().min(2).max(80)).max(5), links: z.array(z.object({ path: z.string().regex(/^\/(?![/\\])/), label: z.string().trim().min(2).max(140) })).max(5),
    }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: boolean; message: string }> => {
    await allow(context as unknown as Ctx);
    const db = context.supabase;
    const { data: s, error } = await db.from("seo_suggestions").select("page_type, page_id, payload").eq("id", data.id).eq("status", "pending").maybeSingle();
    if (error) throw error;
    if (!s) return { ok: false, message: "Cette suggestion a déjà été traitée." };
    if (s.page_type === "guide" || s.page_type === "actualite") {
      const g = await db.from("guides").select("internal_links").eq("id", s.page_id).maybeSingle();
      if (g.error || !g.data) return { ok: false, message: "Cet article n’existe plus." };
      const links = parseLinksJson(g.data.internal_links);
      for (const l of data.links) if (!links.some((x) => x.path === l.path)) links.push(l);
      const up = await db.from("guides").update({ meta_title: data.title, meta_description: data.description, primary_keyword: data.primaryKeyword, secondary_keywords: data.secondaryKeywords, internal_links: links as unknown as Json[] }).eq("id", s.page_id).select("id");
      if (up.error) return { ok: false, message: up.error.code === "P0001" ? up.error.message : "L’article n’a pas pu être modifié." };
    } else {
      const up = await db.from("seo_metadata").upsert({ page_type: s.page_type, page_id: s.page_id, title: data.title, description: data.description }, { onConflict: "page_type,page_id" });
      if (up.error) throw up.error;
    }
    const intent = z.object({ intent: z.string() }).safeParse(s.payload);
    const words = [...new Set([data.primaryKeyword, ...data.secondaryKeywords].map((w) => w.trim()).filter((w) => w.length >= 2))];
    let conflict = "";
    if (data.primaryKeyword) await db.from("seo_keyword_assignments").delete().eq("page_type", s.page_type).eq("page_id", s.page_id).eq("is_primary", true);
    for (const w of words) {
      const norm = w.toLowerCase();
      let k = (await db.from("seo_keywords").select("id").eq("norm", norm).maybeSingle()).data;
      if (!k) k = (await db.from("seo_keywords").insert({ expression: w, source: "ia", ...(intent.success ? { intent: intent.data.intent } : {}) }).select("id").single()).data;
      if (!k) continue;
      const primary = w === data.primaryKeyword;
      if (primary && ((await db.from("seo_keyword_assignments").select("id", { count: "exact", head: true }).eq("keyword_id", k.id).eq("is_primary", true).neq("page_id", s.page_id)).count ?? 0) > 0) conflict = ` Attention : « ${w} » est déjà le mot-clé principal d’une autre page.`;
      const a = await db.from("seo_keyword_assignments").upsert({ keyword_id: k.id, page_type: s.page_type, page_id: s.page_id, is_primary: primary }, { onConflict: "keyword_id,page_type,page_id" });
      if (a.error) console.error("[seo] association impossible", a.error.code);
    }
    await db.from("seo_suggestions").update({ status: "accepted", decided_at: new Date().toISOString(), decided_by: context.userId }).eq("id", data.id);
    return { ok: true, message: `Métadonnées enregistrées.${conflict}` };
  });

export const suggestCalendar = seoFn
  .inputValidator((d) => z.object({ focus: z.string().trim().max(300).default("") }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: boolean; message: string }> => {
    await allow(context as unknown as Ctx);
    const db = context.supabase;
    const { loadInventory, askCalendar } = await import("./seo-center.server");
    const { withGenerationLog } = await import("./ai-studio.server");
    const [pages, planned] = await Promise.all([loadInventory(db), db.from("seo_calendar").select("title").order("created_at", { ascending: false }).limit(200)]);
    const res = await withGenerationLog(db, { actor_id: context.userId, provider: "gemini", model: DEFAULT_GEMINI_MODEL, action: "calendar", topic: data.focus || "Calendrier éditorial" }, () => askCalendar(pages, (planned.data ?? []).map((p) => p.title), data.focus));
    if (!res.ok || !res.data) return { ok: false, message: res.error ?? "Aucune proposition reçue." };
    const { error } = await db.from("seo_calendar").insert(res.data.map((i) => ({ title: i.title, section: i.section, primary_keyword: i.primaryKeyword, secondary_keywords: i.secondaryKeywords, intent: i.intent, audience: i.audience, objective: i.objective, outline: i.outline.join("\n"), priority: i.priority })));
    if (error) throw error;
    return { ok: true, message: `${res.data.length} sujets proposés.` };
  });

export const syncSearchConsole = seoFn
  .inputValidator((d) => z.object({ property: z.string().max(300).default("") }).parse(d))
  .handler(async ({ context, data }): Promise<{ ok: boolean; message: string; choices: string[] }> => {
    await allow(context as unknown as Ctx, true);
    const db = context.supabase;
    const { gscProperties, gscMetrics, GscError } = await import("./seo-center.server");
    try {
      const saved = (await db.from("platform_settings").select("value").eq("key", "seo_property").maybeSingle()).data?.value ?? "";
      const choices = await gscProperties(`${SITE_URL}/`);
      if (choices.length === 0) return { ok: false, message: "Aucun site vérifié ne correspond dans Google Search Console.", choices };
      const wanted = data.property || saved;
      const property = choices.includes(wanted) ? wanted : choices.length === 1 ? choices[0]! : "";
      if (!property) return { ok: false, message: "Plusieurs sites correspondent : choisissez celui à suivre.", choices };
      const rows = await gscMetrics(property);
      const synced_at = new Date().toISOString();
      if (rows.length) {
        const up = await db.from("seo_search_metrics").upsert(rows.map((r) => ({ ...r, synced_at })), { onConflict: "dimension,label" });
        if (up.error) throw up.error;
      }
      await db.from("seo_search_metrics").delete().lt("synced_at", synced_at);
      await db.from("platform_settings").update({ value: property }).eq("key", "seo_property");
      return { ok: true, message: rows.length ? "Statistiques Google mises à jour." : "Connexion réussie. Google n’a encore aucune donnée pour ce site.", choices };
    } catch (e) {
      if (e instanceof GscError) return { ok: false, message: e.message, choices: [] };
      throw e;
    }
  });

export interface LiveCheck { status: number; title: string; description: string; canonical: string; robots: string; h1: number; ogImage: string; jsonLd: string[]; invalidJsonLd: number; missingAlt: number }
/** Lit la page telle qu'un robot la reçoit du site public. */
export const checkLivePage = seoFn
  .inputValidator((d) => z.object({ path: z.string().regex(/^\/(?![/\\])\S*$/).max(300) }).parse(d))
  .handler(async ({ context, data }): Promise<LiveCheck | { error: string }> => {
    await allow(context as unknown as Ctx);
    const { guardedFetch, inspectHtml, SourceError } = await import("./source-fetch.server");
    try {
      const page = await guardedFetch(SITE_URL + data.path, { accept: /text\/html/i, maxBytes: 3 * 1024 * 1024 });
      return { status: page.status, ...inspectHtml(new TextDecoder().decode(page.bytes)) };
    } catch (e) {
      return { error: e instanceof SourceError ? e.message : "La page publique n’a pas pu être lue." };
    }
  });
