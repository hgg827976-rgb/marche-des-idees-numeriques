import { createFileRoute } from "@tanstack/react-router";
import type { StripeEvent } from "@/lib/stripe.server";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["STRIPE_WEBHOOK_SECRET"];
        if (!secret) return new Response("Non configuré", { status: 503 });
        const { verifySignature, readEvent } = await import("@/lib/stripe.server");
        const body = await request.text();
        if (!(await verifySignature(body, request.headers.get("stripe-signature") ?? "", secret)))
          return new Response("Signature invalide", { status: 401 });

        const event = JSON.parse(body) as StripeEvent;
        const change = readEvent(event);
        if (!change) return new Response("ignoré");
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const lookup = db.from("orders").select("id, order_number, is_test");
        const { data: order, error } = change.orderId
          ? await lookup.eq("id", change.orderId).maybeSingle()
          : change.paymentRef
            ? await lookup.eq("provider_payment_id", change.paymentRef).limit(1).maybeSingle()
            : { data: null, error: null };
        if (error) return new Response("Réessayer", { status: 500 });
        if (!order || order.is_test === event.livemode) {
          console.warn("[stripe-webhook] événement sans commande correspondante", event.id, event.type);
          return new Response("ignoré");
        }
        const { data: result, error: applyError } = await db.rpc("apply_payment_event", {
          _provider: "stripe",
          _event_id: event.id,
          _event_type: event.type,
          _outcome: change.outcome,
          _order_id: order.id,
          _amount_cents: change.amount,
          _currency: change.currency,
          _payment_ref: change.paymentRef,
        });
        if (applyError) {
          console.error("[stripe-webhook]", applyError.message);
          return new Response("Réessayer", { status: 500 });
        }
        if (result === "applied" && change.outcome === "paid") {
          const { notifyOwner } = await import("@lovable.dev/email-js");
          await notifyOwner(
            { subject: `DigitalMarket : commande n° ${order.order_number} payée`, text: `Le paiement ${order.is_test ? "de test " : ""}de la commande n° ${order.order_number} est confirmé. Détails dans Administration > Commandes.` },
            { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `paid-${order.id}` },
          );
        }
        return new Response("ok");
      },
    },
  },
});
