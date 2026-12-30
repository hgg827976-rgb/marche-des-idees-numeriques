import { type Cv, contactLine, cvSections } from "@/lib/cv";
import { cn } from "@/lib/utils";

export interface CvPreviewProps {
  cv: Cv;
  className?: string;
}

/** Aperçu du CV : même contenu et même ordre que le PDF. */
export function CvPreview({ cv, className }: CvPreviewProps) {
  const modern = cv.template === "moderne";
  const sections = cvSections(cv);
  const contact = contactLine(cv);
  return (
    <div className={cn("cv-sheet min-h-[34rem] overflow-hidden border bg-card text-sm leading-relaxed text-card-foreground wrap-anywhere", className)}>
      <div className={modern ? "bg-night px-6 py-7 text-night-foreground sm:px-10" : "px-6 pt-9 text-center sm:px-10"}>
        <p className={cn("text-2xl font-bold leading-tight sm:text-3xl", !cv.fullName && "opacity-50")}>{cv.fullName || "Votre nom"}</p>
        <p className={cn("mt-1 text-base", modern ? "font-bold text-night-muted" : "text-muted-foreground", !cv.jobTitle && "opacity-60")}>{cv.jobTitle || "Poste recherché"}</p>
        {contact.length > 0 && <p className={cn("mt-3 text-xs", modern ? "text-night-muted" : "text-muted-foreground")}>{contact.join("  ·  ")}</p>}
      </div>
      <div className="space-y-6 px-6 py-7 sm:px-10">
        {sections.length === 0 && <p className="text-muted-foreground">Votre CV se construit ici au fur et à mesure que vous remplissez les rubriques.</p>}
        {sections.map((s) => (
          <section key={s.title}>
            <h3 className={cn("border-b pb-1 text-base font-bold", modern ? "text-primary" : "border-foreground")}>{s.title}</h3>
            {s.kind === "text" ? (
              <p className="mt-2 whitespace-pre-line">{s.text}</p>
            ) : (
              <div className="mt-2 space-y-3">
                {s.entries.map((e, i) => (
                  <div key={i}>
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="min-w-0 font-bold">{e.title}</p>
                      {e.date && <p className="max-w-[50%] shrink-0 text-xs text-muted-foreground">{e.date}</p>}
                    </div>
                    {e.place && <p className="text-muted-foreground">{e.place}</p>}
                    {e.lines.length > 0 && (
                      <ul className={cn("mt-1 list-disc space-y-0.5 pl-4", modern && "marker:text-primary")}>
                        {e.lines.map((l, j) => <li key={j}>{l}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
