import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type CvDraft, cvWriteInputSchema } from "./cv";

const quotaSchema = z.object({ user_left: z.number(), site_left: z.number() });

export const getCvQuota = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("cv_ai_quota", { _user_id: context.userId });
    if (error) throw error;
    const q = quotaSchema.parse(data);
    return { userLeft: q.user_left, siteOpen: q.site_left > 0 };
  });

/** Rédige le CV avec Lovable AI Gateway. Le contenu n'est ni enregistré ni journalisé : seul le décompte l'est. */
export const writeCvWithAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => cvWriteInputSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; draft: CvDraft } | { ok: false; error: string }> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const claim = await supabaseAdmin.rpc("claim_cv_generation", { _user_id: context.userId });
    if (claim.error) {
      if (claim.error.code === "P0001") return { ok: false, error: claim.error.message };
      console.error("[cv] claim failed", claim.error.code);
      return { ok: false, error: "La rédaction par IA est momentanément indisponible." };
    }
    const { writeCv } = await import("./cv.server");
    const result = await writeCv(data);
    const status = result.ok ? "completed" : result.charged ? "failed" : "released";
    const { error } = await supabaseAdmin
      .from("cv_generations")
      .update({ status, completed_at: new Date().toISOString() })
      .eq("id", claim.data);
    if (error) console.error("[cv] log update failed", error.code);
    return result.ok ? result : { ok: false, error: result.error };
  });
