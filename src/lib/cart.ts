import { useSyncExternalStore } from "react";

const KEY = "digitalmarket_cart";
const EMPTY: string[] = [];
let cache: string[] | null = null;
const listeners = new Set<() => void>();

function read(): string[] {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}
function write(ids: string[]) {
  cache = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Stockage indisponible : le panier reste valable pour cette visite.
  }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      l();
    }
  };
  listeners.add(l);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export const cart = {
  add: (id: string) => {
    if (!read().includes(id)) write([...read(), id]);
  },
  remove: (id: string) => write(read().filter((x) => x !== id)),
  clear: () => write([]),
};
export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
