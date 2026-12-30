import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

/** Une adresse introuvable est comparée aux redirections enregistrées ; une page existante n'est jamais détournée. */
const redirectMiddleware = createMiddleware().server(async ({ next, request, pathname }) => {
  const result = await next();
  if (result.response?.status !== 404 || request.method !== "GET" || pathname.startsWith("/api/") || pathname.startsWith("/_")) return result;
  let from: string;
  try {
    from = decodeURI(pathname).replace(/(.)\/$/, "$1");
  } catch {
    return result;
  }
  const { supabasePublic } = await import("@/integrations/supabase/client.server");
  const { data } = await supabasePublic.from("seo_redirects").select("to_path").eq("from_path", from).maybeSingle();
  if (!data) return result;
  if (data.to_path) return new Response(null, { status: 301, headers: { Location: data.to_path } });
  return new Response(result.response.body, { status: 410, headers: result.response.headers });
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware, redirectMiddleware],
}));
