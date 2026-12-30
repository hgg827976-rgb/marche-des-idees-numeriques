import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getIntegrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) throw new Error("Accès refusé");
    const { stripeStatus } = await import("./stripe.server");
    return stripeStatus();
  });

export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; url: string } | { ok: false; error: string }> => {
    const no = (error: string) => ({ ok: false as const, error });
    const { stripe, stripeStatus } = await import("./stripe.server");
    const [{ data: order }, { data: mode }, { data: admin }] = await Promise.all([
      context.supabase.from("orders").select("id, order_number, email, status, is_test, total_cents, currency, provider_session_id, order_items(title)").eq("id", data.orderId).eq("user_id", context.userId).maybeSingle(),
      context.supabase.from("platform_settings").select("value").eq("key", "payment_mode").maybeSingle(),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    if (!order || order.status !== "pending") return no("Cette commande ne peut pas être payée.");
    const live = mode?.value === "live";
    const s = stripeStatus();
    // Une carte de test ne doit jamais donner accès à un vrai fichier à un visiteur.
    if (!live && !(mode?.value === "test" && admin)) return no("Le paiement n’est pas encore ouvert.");
    if (s.key !== (live ? "live" : "test") || !s.webhook) return no("Le paiement n’est pas encore configuré.");
    if (order.is_test === live) return no("Cette commande a été créée dans un autre mode. Passez une nouvelle commande.");
    interface Session { id: string; url: string | null; status: string }
    try {
      if (order.provider_session_id) {
        const old = await stripe<Session>(`checkout/sessions/${order.provider_session_id}`);
        if (old.status === "open" && old.url) return { ok: true, url: old.url };
        return no(old.status === "complete" ? "Votre paiement est en cours de confirmation." : "Cette page de paiement a expiré. Passez une nouvelle commande.");
      }
      const req = getRequest();
      const origin = req.headers.get("origin") ?? new URL(req.url).origin;
      const back = `${origin}/compte/commandes/${order.id}`;
      const session = await stripe<Session>(
        "checkout/sessions",
        {
          mode: "payment",
          locale: "fr",
          customer_email: order.email,
          client_reference_id: order.id,
          "metadata[order_id]": order.id,
          "payment_intent_data[metadata][order_id]": order.id,
          "line_items[0][quantity]": "1",
          "line_items[0][price_data][currency]": order.currency.toLowerCase(),
          "line_items[0][price_data][unit_amount]": String(order.total_cents),
          "line_items[0][price_data][product_data][name]": `Commande DigitalMarket n° ${order.order_number}`,
          "line_items[0][price_data][product_data][description]": order.order_items.map((i) => i.title).join(", ").slice(0, 500),
          success_url: `${back}?paiement=retour`,
          cancel_url: back,
        },
        `checkout-${order.id}`,
      );
      if (!session.url) return no("Le paiement est momentanément indisponible.");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("orders").update({ provider: "stripe", provider_session_id: session.id }).eq("id", order.id);
      if (error) throw error;
      return { ok: true, url: session.url };
    } catch (e) {
      console.error("[checkout]", e);
      return no("Le paiement est momentanément indisponible.");
    }
  });
