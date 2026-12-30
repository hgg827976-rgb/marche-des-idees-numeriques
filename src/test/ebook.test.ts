import { describe, expect, it } from "vitest";
import { ebookChecklist, isValidIsbn, parseEbook } from "../lib/ebook";

describe("fiche ebook", () => {
  it("contrôle la clé des ISBN", () => {
    for (const ok of ["978-2-07-036822-8", "9782070368228", "0-306-40615-2", "080442957X"]) expect(isValidIsbn(ok), ok).toBe(true);
    for (const bad of ["978-2-07-036822-7", "123", "", "9992070368228"]) expect(isValidIsbn(bad), bad).toBe(false);
  });
  it("ignore une valeur illisible sans perdre le reste de la fiche", () => {
    expect(parseEbook({ authors: "Léa", pages: "abc", accessibility: 4 })).toMatchObject({ authors: "Léa", pages: null, accessibility: [] });
  });
  it("signale les éléments obligatoires manquants", () => {
    const p = { ebook: { authors: "Léa", language: "fr", toc: "Un", rightsConfirmed: true }, cover_path: null, preview_path: null, highlights: [], description: "" };
    expect(ebookChecklist(p, 0).filter((c) => c.required && !c.done).map((c) => c.label)).toEqual(["Image de couverture", "Fichier à livrer"]);
    expect(ebookChecklist({ ...p, cover_path: "a/b.jpg" }, 1).some((c) => c.required && !c.done)).toBe(false);
  });
});
