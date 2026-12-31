import { describe, expect, it } from "vitest";
import { guideSeoIssues } from "@/lib/guide-seo";

describe("contrôle des métadonnées des guides", () => {
  it("signale le résumé absent et le repli sur le titre", () => {
    expect(guideSeoIssues("Un guide", "")).toEqual([
      "Résumé absent : le titre sert de description",
    ]);
    expect(guideSeoIssues("Un guide", " ")).toEqual(["Résumé composé uniquement d'espaces"]);
  });
  it("mesure le titre réellement émis et signale les résumés longs", () => {
    expect(guideSeoIssues("A".repeat(44), "x".repeat(160))).toEqual([]);
    expect(guideSeoIssues("A".repeat(45), "x".repeat(161))).toEqual([
      "Titre supérieur à 60 caractères",
      "Résumé supérieur à 160 caractères",
    ]);
  });
  it("n’ajoute pas le nom du site lorsqu’il est déjà dans le titre", () => {
    expect(guideSeoIssues(`DigitalMarket ${"x".repeat(46)}`, "Résumé")).toEqual([]);
  });
});
