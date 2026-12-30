import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  AI_PROVIDERS,
  aiEditInputSchema,
  generateArticleInputSchema,
} from "./ai-studio.types";

const RUNNING_LOCK_WINDOW_MS = 2 * 60 * 1000;

export const getAiStudioStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");
    const { getProviderStatuses } = await import("./ai-studio.server");
    const configured = getProviderStatuses();
    const [countRes, errRes, lastRes] = await Promise.all([
      context.supabase.from("ai_generations").select("id", { count: "exact", head: true }),
      context.supabase
        .from("ai_generations")
        .select("id", { count: "exact", head: true })
        .in("status", ["error", "quota_exceeded"]),
      context.supabase
        .from("ai_generations")
        .select("created_at, provider, model, status, error_message")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    return {
      providers: AI_PROVIDERS.map((p) => ({
        ...p,
        configured: configured[p.id],
      })),
      totalGenerations: countRes.count ?? 0,
      errorCount: errRes.count ?? 0,
      lastGeneration: lastRes.data ?? null,
    };
  });

export const generateAiArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => generateArticleInputSchema.parse(d))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const checkAdmin = async () =>
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const role = await checkAdmin();
    if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");

    const lockSince = new Date(Date.now() - RUNNING_LOCK_WINDOW_MS).toISOString();
    const { count: runningCount } = await context.supabase
      .from("ai_generations")
      .select("id", { count: "exact", head: true })
      .eq("status", "running")
      .gte("created_at", lockSince);
    if ((runningCount ?? 0) > 0) {
      return {
        ok: false,
        data: null,
        status: "busy" as const,
        httpStatus: 429,
        error: "Une génération IA est déjà en cours. Patientez quelques secondes avant de relancer.",
        generationId: null as string | null,
      };
    }

    const { data: runRow } = await context.supabase
      .from("ai_generations")
      .insert({
        actor_id: context.userId,
        provider: data.provider,
        model: data.model,
        action: "generate",
        topic: data.topic,
        status: "running",
      })
      .select("id")
      .single();

    const [cats, prods] = await Promise.all([
      context.supabase.from("categories").select("slug, name").eq("is_active", true).order("sort_order").limit(20),
      context.supabase
        .from("products")
        .select("slug, title, is_demo")
        .eq("status", "approved")
        .order("published_at", { ascending: false })
        .limit(12),
    ]);

    const { generateArticleWithProvider } = await import("./ai-studio.server");
    const result = await generateArticleWithProvider(checkAdmin, data, {
      categories: cats.data ?? [],
      products: (prods.data ?? []).map((p) => ({ slug: p.slug, title: p.title, isDemo: p.is_demo })),
    });

    if (runRow?.id) {
      await context.supabase
        .from("ai_generations")
        .update({
          status: result.ok ? "completed" : result.status === "quota_exceeded" ? "quota_exceeded" : "error",
          http_status: result.httpStatus,
          error_message: result.error,
          completed_at: new Date().toISOString(),
        })
        .eq("id", runRow.id);
    }

    return { ...result, generationId: runRow?.id ?? null };
  });

export const runAiEditAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => aiEditInputSchema.parse(d))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const checkAdmin = async () =>
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const role = await checkAdmin();
    if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");

    const lockSince = new Date(Date.now() - RUNNING_LOCK_WINDOW_MS).toISOString();
    const { count: runningCount } = await context.supabase
      .from("ai_generations")
      .select("id", { count: "exact", head: true })
      .eq("status", "running")
      .gte("created_at", lockSince);
    if ((runningCount ?? 0) > 0) {
      return {
        ok: false,
        data: null,
        status: "busy" as const,
        httpStatus: 429,
        error: "Une opération IA est déjà en cours. Patientez quelques secondes.",
      };
    }

    const { data: runRow } = await context.supabase
      .from("ai_generations")
      .insert({
        actor_id: context.userId,
        guide_id: data.guideId ?? null,
        provider: data.provider,
        model: data.model,
        action: data.action,
        topic: data.title || data.action,
        status: "running",
      })
      .select("id")
      .single();

    const { runEditActionWithProvider } = await import("./ai-studio.server");
    const result = await runEditActionWithProvider(checkAdmin, data);

    if (runRow?.id) {
      await context.supabase
        .from("ai_generations")
        .update({
          status: result.ok ? "completed" : result.status === "quota_exceeded" ? "quota_exceeded" : "error",
          http_status: result.httpStatus,
          error_message: result.error,
          completed_at: new Date().toISOString(),
        })
        .eq("id", runRow.id);
    }

    return result;
  });