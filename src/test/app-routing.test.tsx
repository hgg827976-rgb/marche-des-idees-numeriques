import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { isPurchasableProduct } from "@/lib/catalog.functions";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  describe("disponibilité des produits", () => {
    it("n’autorise à l’achat que les produits officiels non démo", () => {
      expect(isPurchasableProduct({ is_demo: false, seller_id: null })).toBe(true);
      expect(isPurchasableProduct({ is_demo: true, seller_id: null })).toBe(false);
      expect(isPurchasableProduct({ is_demo: false, seller_id: "seller-id" })).toBe(false);
    });
  });
  it.each(["/centre-ia", "/prompts", "/outils-ia", "/actualites", "/communaute"])(
    "matches the new public section at %s",
    (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      const matches = router.matchRoutes(path);

      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    },
  );

  it("matches the authenticated admin SEO route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/admin/seo");

    expect(matches.at(-1)?.routeId).toBe("/_authenticated/admin/seo");
  });
});
