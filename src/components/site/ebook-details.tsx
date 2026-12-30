import { BookOpen, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EBOOK_ACCESS, type Ebook, chapters, labelOf } from "@/lib/ebook";

export interface EbookDetailsProps {
  ebook: Ebook;
  previewUrl: string | null;
}
/** Informations de lecture d'un ebook ; chaque bloc disparaît s'il n'est pas renseigné. */
export function EbookDetails({ ebook: e, previewUrl }: EbookDetailsProps) {
  const toc = chapters(e.toc);
  const access = EBOOK_ACCESS.filter((a) => e.accessibility.includes(a.value));
  if (!previewUrl && toc.length === 0 && !e.audience && !e.prerequisites && !e.authorBio && access.length === 0) return null;
  return (
    <div className="mt-14 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div className="space-y-6">
        {toc.length > 0 && (
          <section>
            <h2 className="text-2xl font-extrabold">Sommaire</h2>
            <ol className="mt-4 divide-y border-y">
              {toc.map((c, i) => <li key={i} className="grid grid-cols-[2.5rem_1fr] py-3"><span className="font-bold tabular-nums text-primary">{i + 1}</span><span className="wrap-anywhere">{c}</span></li>)}
            </ol>
          </section>
        )}
        {previewUrl && <Button asChild variant="outline" size="lg"><a href={previewUrl} target="_blank" rel="noreferrer"><BookOpen /> Lire un extrait gratuit (PDF)</a></Button>}
      </div>
      <div className="space-y-10">
        {(e.audience || e.prerequisites) && (
          <section>
            <h2 className="text-2xl font-extrabold">Pour qui ?</h2>
            {e.audience && <p className="mt-4 whitespace-pre-line leading-relaxed">{e.audience}</p>}
            {e.prerequisites && <p className="mt-3 text-sm"><strong>Prérequis :</strong> {e.prerequisites}</p>}
          </section>
        )}
        {e.authorBio && (
          <section>
            <h2 className="text-2xl font-extrabold">L’auteur</h2>
            {e.authors && <p className="mt-4 font-bold">{e.authors}</p>}
            <p className="mt-2 whitespace-pre-line leading-relaxed">{e.authorBio}</p>
          </section>
        )}
        {access.length > 0 && (
          <section>
            <h2 className="text-2xl font-extrabold">Accessibilité</h2>
            <p className="mt-2 text-sm text-muted-foreground">Déclarée par le vendeur.</p>
            <ul className="mt-3 space-y-2">{access.map((a) => <li key={a.value} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />{labelOf(EBOOK_ACCESS, a.value)}</li>)}</ul>
          </section>
        )}
      </div>
    </div>
  );
}
