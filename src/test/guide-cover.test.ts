import { describe, expect, it } from "vitest";
import { joinGuideCover, splitGuideCover } from "@/lib/guide-cover";

describe("couverture des guides", () => {
  it("préserve intégralement les anciens contenus, y compris les images en première ligne", () => {
    const body = "![illustration](https://example.com/image.jpg)\n\nTexte\n";
    expect(splitGuideCover(body)).toEqual({ cover: null, body });
    expect(joinGuideCover(body, null)).toBe(body);
  });

  it("conserve le texte exact lors de l'ajout, la modification et le retrait d'une couverture", () => {
    const body = "\nTexte existant\n\n";
    const cover = { url: "https://example.com/image_(1).jpg", alt: "Texte ] et é" };
    const saved = joinGuideCover(body, cover);
    expect(splitGuideCover(saved)).toEqual({ cover, body });
    expect(joinGuideCover(splitGuideCover(saved).body, null)).toBe(body);
  });

  it("ne supprime pas un préfixe corrompu ou une URL non prise en charge", () => {
    for (const body of [
      "<!-- digitalmarket:cover:v1:%bad -->\nTexte",
      "<!-- digitalmarket:cover:v1:%7B%22url%22%3A%22javascript%3Aalert(1)%22%2C%22alt%22%3A%22x%22%7D -->\nTexte",
    ])
      expect(splitGuideCover(body)).toEqual({ cover: null, body });
  });
});
