import { siteUrl } from "@/lib/seo";

export interface SerpPreviewProps { title: string; description: string; path: string; image?: string }
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** Aperçu indicatif : Google peut choisir un autre titre ou un autre extrait. */
export function SerpPreview({ title, description, path, image }: SerpPreviewProps) {
  const url = siteUrl(path).replace("https://", "").split("/").filter(Boolean).join(" › ");
  const result = (label: string, className: string, titleMax: number) => (
    <figure className={className}>
      <figcaption className="mb-2 text-xs font-semibold text-muted-foreground">{label}</figcaption>
      <div className="rounded-lg border bg-card p-4">
        <p className="truncate text-xs text-muted-foreground">{url}</p>
        <p className="mt-1 text-lg leading-snug text-primary">{cut(title || "Titre à compléter", titleMax)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{cut(description || "Description à compléter", 158)}</p>
      </div>
    </figure>
  );
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      {result("Google sur ordinateur", "min-w-0", 60)}
      {result("Google sur téléphone", "w-full max-w-[22rem] min-w-0", 70)}
      <figure className="min-w-0 max-w-md">
        <figcaption className="mb-2 text-xs font-semibold text-muted-foreground">Partage sur les réseaux sociaux</figcaption>
        <div className="overflow-hidden rounded-lg border bg-card">
          {image ? <img src={image} alt="" className="aspect-[16/9] w-full object-cover" /> : <div className="grid aspect-[3/1] place-items-center bg-secondary text-sm text-muted-foreground">Pas d’image de partage</div>}
          <div className="p-3"><p className="font-bold">{cut(title, 80)}</p><p className="mt-1 text-sm text-muted-foreground">{cut(description, 110)}</p></div>
        </div>
      </figure>
      <p className="text-xs text-muted-foreground">Aperçus indicatifs : Google et les réseaux sociaux peuvent afficher un autre texte.</p>
    </div>
  );
}
