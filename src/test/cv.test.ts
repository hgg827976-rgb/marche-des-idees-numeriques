import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { PaymentRequiredError } from "@lovable.dev/ai-gateway";
import { describe, expect, it, vi } from "vitest";
import { type Cv, applyDraft, cvSchema, cvWriteInputSchema, emptyCv, toWriteInput } from "../lib/cv";
import { buildCvPdf, wrap } from "../lib/cv-pdf";
import { writeCv } from "../lib/cv.server";

const cv: Cv = {
  ...emptyCv(),
  fullName: "Léa Šimůnek", email: "lea@example.com", phone: "+32 470 00 00 00", city: "Namur", link: "example.com/lea",
  jobTitle: "Assistante administrative",
  experiences: [{ id: "a", role: "Employée", company: "Garage Dupont", start: "2021", end: "2024", details: "accueil\nfactures" }],
  education: [{ id: "b", degree: "Bachelier", school: "HEPN", year: "2020" }],
  skills: "Excel",
};
const draft = { summary: "Assistante administrative formée à la facturation.", experiences: [{ id: "a", bullets: ["Accueil des clients"] }, { id: "inconnu", bullets: ["Inventé"] }], skills: ["Excel", "Facturation"] };
type Stream = NonNullable<Parameters<typeof writeCv>[1]>;
const streamOf = (events: unknown[]) => vi.fn(async () => (async function* () { yield* events; })()) as unknown as Stream;

describe("générateur de CV", () => {
  it("n'envoie jamais le nom ni les coordonnées à l'IA", async () => {
    const stream = streamOf([{ type: "response.output_text.delta", delta: JSON.stringify(draft) }, { type: "response.completed" }]);
    const res = await writeCv(cvWriteInputSchema.parse(toWriteInput(cv, "")), stream);
    expect(res).toEqual({ ok: true, draft });
    const sent = JSON.stringify(vi.mocked(stream).mock.calls[0]);
    for (const secret of [cv.fullName, cv.email, cv.phone, cv.city, cv.link]) expect(sent).not.toContain(secret);
    expect(cvWriteInputSchema.safeParse({ ...toWriteInput(cv, ""), fullName: "Léa" }).success).toBe(false);
  });
  it("ne laisse pas l'IA changer postes, employeurs, dates ou diplômes", () => {
    const next = applyDraft(cv, draft);
    expect(next.experiences).toEqual([{ ...cv.experiences[0], details: "Accueil des clients" }]);
    expect(next.education).toEqual(cv.education);
    expect(next.fullName).toBe(cv.fullName);
  });
  it("garde un brouillon relisible quand l'IA écrit trop long", () => {
    const next = applyDraft(cv, { ...draft, experiences: [{ id: "a", bullets: Array(6).fill("x".repeat(400)) }], skills: Array(16).fill("y".repeat(80)) });
    expect(cvSchema.safeParse(next).success).toBe(true);
    expect(next.experiences[0]?.details.split("\n")).toHaveLength(3);
  });
  it("refuse une demande sans parcours", () => {
    expect(cvWriteInputSchema.safeParse(toWriteInput({ ...emptyCv(), jobTitle: "Vendeur" }, "")).success).toBe(false);
  });
  it("rejette une réponse interrompue, qui reste décomptée", async () => {
    const res = await writeCv(toWriteInput(cv, ""), streamOf([{ type: "response.output_text.delta", delta: JSON.stringify(draft) }]));
    expect(res).toMatchObject({ ok: false, charged: true });
  });
  it("ne décompte pas une demande refusée faute de crédits", async () => {
    const error = Object.assign(Object.create(PaymentRequiredError.prototype), { code: "payment_required", httpStatus: 402 });
    const res = await writeCv(toWriteInput(cv, ""), vi.fn().mockRejectedValue(error) as unknown as Stream);
    expect(res).toMatchObject({ ok: false, charged: false });
  });
  it("coupe un lien plus large que la page", () => {
    expect(wrap("abcdefghij kl", 4, (s) => s.length)).toEqual(["abcd", "efgh", "ij", "kl"]);
  });
  it("produit un PDF de plusieurs pages quand le CV est long", async () => {
    const font = (w: number) => new Uint8Array(readFileSync(`src/assets/fonts/cv-noto-sans-${w}.ttf`));
    const long: Cv = { ...cv, fullName: "Léa 🎉", experiences: Array.from({ length: 8 }, (_, i) => ({ ...cv.experiences[0]!, id: String(i), details: "Mission détaillée en français\n".repeat(12) })) };
    const count = async (c: Cv) => (await PDFDocument.load(await buildCvPdf(c, { regular: font(400), bold: font(700) }))).getPageCount();
    expect(await count(cv)).toBe(1);
    expect(await count(long)).toBeGreaterThan(1);
  });
});
