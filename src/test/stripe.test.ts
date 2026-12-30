import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { readEvent, verifySignature } from "@/lib/stripe.server";
import { parsePrice, slugify } from "@/lib/format";

const secret = "secret-de-test";
const now = 1_800_000_000_000;
const sign = (body: string, t = now / 1000, s = secret) => `t=${t},v1=${createHmac("sha256", s).update(`${t}.${body}`).digest("hex")}`;

describe("signature du webhook", () => {
  it("accepte une signature exacte", async () => expect(await verifySignature("{}", sign("{}"), secret, now)).toBe(true));
  it("refuse un corps modifié, un autre secret, un envoi ancien ou un en-tête vide", async () => {
    expect(await verifySignature('{"a":1}', sign("{}"), secret, now)).toBe(false);
    expect(await verifySignature("{}", sign("{}", now / 1000, "autre"), secret, now)).toBe(false);
    expect(await verifySignature("{}", sign("{}", now / 1000 - 600), secret, now)).toBe(false);
    expect(await verifySignature("{}", "", secret, now)).toBe(false);
  });
});
describe("lecture des événements", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const ev = (type: string, object: Record<string, unknown>) => readEvent({ id: "evt", type, livemode: false, data: { object: { metadata: { order_id: id }, currency: "eur", ...object } } });
  it("ne confirme une session que si elle est payée", () => {
    expect(ev("checkout.session.completed", { payment_status: "unpaid", amount_total: 1900 })).toBeNull();
    expect(ev("checkout.session.completed", { payment_status: "paid", amount_total: 1900 })).toMatchObject({ outcome: "paid", orderId: id, amount: 1900 });
  });
  it("traduit échec et remboursement", () => {
    expect(ev("checkout.session.expired", {})?.outcome).toBe("failed");
    expect(ev("charge.refunded", { amount_refunded: 500 })).toMatchObject({ outcome: "refunded", amount: 500 });
  });
});
describe("saisie", () => {
  it("lit les prix français", () => {
    expect(parsePrice("19,90 €")).toBe(1990);
    expect(parsePrice("abc")).toBeNull();
  });
  it("crée des adresses propres", () => expect(slugify("Été : 10 modèles !")).toBe("ete-10-modeles"));
});
