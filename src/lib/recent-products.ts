const STORAGE_KEY = "digitalmarket.recent-products.v1";
const MAX_RECENT_PRODUCTS = 8;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isProductId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readRecentProductIds(): string[] {
  const store = storage();
  if (!store) return [];
  try {
    const value: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter(isProductId))].slice(0, MAX_RECENT_PRODUCTS);
  } catch {
    return [];
  }
}

export function recordRecentProduct(id: string): void {
  const store = storage();
  if (!store || !isProductId(id)) return;
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify(
        [id, ...readRecentProductIds().filter((recentId) => recentId !== id)].slice(
          0,
          MAX_RECENT_PRODUCTS,
        ),
      ),
    );
  } catch {
    // Product browsing still works when local storage is unavailable.
  }
}

export function clearRecentProducts(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Clearing an optional local history must not block navigation.
  }
}
