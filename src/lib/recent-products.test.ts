import { beforeEach, describe, expect, it } from "vitest";
import { clearRecentProducts, readRecentProductIds, recordRecentProduct } from "./recent-products";

const ids = [
  "00000000-0000-4000-8000-000000000001",
  "00000000-0000-4000-8000-000000000002",
  "00000000-0000-4000-8000-000000000003",
] as const;

describe("recently viewed products", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
        clear: () => values.clear(),
      },
    });
  });

  it("keeps products in most-recent-first order without duplicates", () => {
    recordRecentProduct(ids[0]);
    recordRecentProduct(ids[1]);
    recordRecentProduct(ids[0]);

    expect(readRecentProductIds()).toEqual([ids[0], ids[1]]);
  });

  it("ignores malformed IDs and limits history to eight products", () => {
    for (let i = 0; i < 10; i++) {
      recordRecentProduct(`00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`);
    }
    recordRecentProduct("not-a-product-id");

    expect(readRecentProductIds()).toHaveLength(8);
    expect(readRecentProductIds()).not.toContain("not-a-product-id");
  });

  it("clears the local history", () => {
    recordRecentProduct(ids[2]);
    clearRecentProducts();

    expect(readRecentProductIds()).toEqual([]);
  });
});
