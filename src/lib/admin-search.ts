/** Nettoie une saisie destinée aux filtres PostgREST `.or()` et `.ilike()`. */
export function sanitizeAdminSearch(value: string): string {
  return value
    .trim()
    .slice(0, 120)
    .replace(/[%,_()\\:.*"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
