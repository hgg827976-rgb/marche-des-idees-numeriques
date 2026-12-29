export const COUNTRIES = [
  { code: "BE", label: "Belgique" },
  { code: "FR", label: "France" },
  { code: "LU", label: "Luxembourg" },
  { code: "CH", label: "Suisse" },
] as const;

export const countryLabel = (code: string | null) =>
  COUNTRIES.find((c) => c.code === code)?.label ?? "Non renseigné";

const eur = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
export const formatPrice = (cents: number) => eur.format(cents / 100);

export const formatDate = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeZone: "Europe/Brussels" }).format(
        new Date(iso),
      )
    : "—";

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("fr-BE", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Brussels",
  }).format(new Date(iso));

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
    : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

/** Convertit « 19,90 » ou « 19.90 » en centimes, null si illisible. */
export function parsePrice(input: string): number | null {
  const s = input.trim().replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
export const STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Brouillon", tone: "neutral" },
  pending: { label: "En attente", tone: "warning" },
  approved: { label: "Approuvé", tone: "success" },
  rejected: { label: "Refusé", tone: "danger" },
  archived: { label: "Archivé", tone: "neutral" },
  paid: { label: "Payée", tone: "success" },
  failed: { label: "Échouée", tone: "danger" },
  refunded: { label: "Remboursée", tone: "neutral" },
  active: { label: "Actif", tone: "success" },
  suspended: { label: "Suspendu", tone: "danger" },
};

/** Les règles métier de la base répondent en français (P0001) ; le reste devient générique. */
export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "code" in e) {
    const { code, message } = e as { code: unknown; message?: unknown };
    if (code === "P0001" && typeof message === "string") return message;
    if (code === "23505") return "Cet élément existe déjà.";
    if (code === "23503") return "Cet élément est encore utilisé ailleurs : archivez-le plutôt.";
    if (code === "23514") return "Une valeur saisie n’est pas acceptée. Vérifiez les champs.";
    if (code === "42501") return "Vous n’avez pas l’autorisation d’effectuer cette action.";
  }
  if (e instanceof UserError) return e.message;
  return "Une erreur est survenue. Réessayez dans un instant.";
}
export class UserError extends Error {}
