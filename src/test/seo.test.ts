import { describe, expect, it } from "vitest";
import { breadcrumbs, pageHead } from "../lib/seo";

describe("référencement", () => {
  it("donne la même adresse publique au lien canonique et au partage", () => {
    const h = pageHead("Guides", "Texte", { path: "/guides" });
    expect(h.links).toEqual([{ rel: "canonical", href: "https://digital-market-ia.lovable.app/guides" }]);
    expect(h.meta).toContainEqual({ property: "og:url", content: "https://digital-market-ia.lovable.app/guides" });
  });
  it("échappe le texte des données structurées et numérote le fil d’Ariane", () => {
    const h = pageHead("A", "B", { jsonLd: [breadcrumbs(["</script>", "/x"])] });
    expect(h.scripts?.[0]?.children).not.toContain("<");
    expect(JSON.parse(h.scripts![0]!.children).itemListElement).toMatchObject([{ position: 1, name: "Accueil" }, { position: 2, item: "https://digital-market-ia.lovable.app/x" }]);
  });
});
