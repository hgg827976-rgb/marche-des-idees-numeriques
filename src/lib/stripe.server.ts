/** Appels Stripe côté serveur uniquement. Sans clé, le service se déclare « non configuré ». */
export interface StripeEvent {
  id: string;
  type: string;
  livemode: boolean;
  data: { object: Record<string, unknown> };
}
export type Outcome = "paid" | "failed" | "refunded";

export function stripeStatus() {
  const key = process.env["STRIPE_SECRET_KEY"] ?? "";
  return {
    key: /^(sk|rk)_live_/.test(key) ? ("live" as const) : /^(sk|rk)_test_/.test(key) ? ("test" as const) : null,
    webhook: Boolean(process.env["STRIPE_WEBHOOK_SECRET"]),
  };
}

export async function stripe<T>(path: string, body?: Record<string, string>, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env["STRIPE_SECRET_KEY"] ?? ""}`,
      ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    ...(body ? { body: new URLSearchParams(body).toString() } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("[stripe]", res.status, (await res.text()).slice(0, 500));
    throw new Error("Stripe indisponible");
  }
  return (await res.json()) as T;
}

/** Vérifie l'en-tête Stripe-Signature (HMAC SHA-256 sur « t.corps », tolérance 5 minutes). */
export async function verifySignature(body: string, header: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  if (!secret || !t || !/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const [k, v] of parts) {
    if (k !== "v1" || !v || !/^[0-9a-f]{64}$/.test(v)) continue;
    const sig = Uint8Array.from(v.match(/../g) ?? [], (h) => parseInt(h, 16));
    if (await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(`${t}.${body}`))) return true;
  }
  return false;
}

/** Traduit un événement Stripe ; null pour tout ce qui ne change pas une commande. */
export function readEvent(e: StripeEvent): { outcome: Outcome; orderId: string | null; amount: number; currency: string; paymentRef: string } | null {
  const o = e.data.object;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const num = (v: unknown) => (typeof v === "number" ? v : 0);
  const meta = (o["metadata"] ?? {}) as Record<string, unknown>;
  const id = str(meta["order_id"]);
  const base = { orderId: /^[0-9a-f-]{36}$/i.test(id) ? id : null, currency: str(o["currency"]), paymentRef: str(o["payment_intent"]) };
  switch (e.type) {
    case "checkout.session.completed":
      return o["payment_status"] === "paid" ? { ...base, outcome: "paid", amount: num(o["amount_total"]) } : null;
    case "checkout.session.async_payment_succeeded":
      return { ...base, outcome: "paid", amount: num(o["amount_total"]) };
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired":
      return { ...base, outcome: "failed", amount: num(o["amount_total"]) };
    case "charge.refunded":
      return { ...base, outcome: "refunded", amount: num(o["amount_refunded"]) };
    default:
      return null;
  }
}
