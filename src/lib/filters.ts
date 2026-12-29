import { z } from "zod";
import type { CatalogFilters } from "./queries";

export const filtersSchema = z.object({
  q: z.coerce.string().optional().catch(undefined),
  format: z.string().optional().catch(undefined),
  max: z.number().optional().catch(undefined),
  sort: z.string().optional().catch(undefined),
  page: z.number().int().optional().catch(undefined),
});

/** Retire les champs vides pour garder des URL propres et des clés de cache stables. */
export function cleanFilters(s: { [K in keyof CatalogFilters]?: CatalogFilters[K] | undefined }): CatalogFilters {
  const f: CatalogFilters = {};
  if (s.q) f.q = s.q.slice(0, 200);
  if (s.category) f.category = s.category;
  if (s.format) f.format = s.format;
  if (s.max && s.max > 0) f.max = s.max;
  if (s.sort) f.sort = s.sort;
  if (s.page && s.page > 1) f.page = s.page;
  return f;
}
