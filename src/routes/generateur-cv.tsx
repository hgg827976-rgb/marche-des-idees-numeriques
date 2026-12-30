import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Sparkles, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { CvForm } from "@/components/site/cv-form";
import { CvPreview } from "@/components/site/cv-preview";
import { Field, Loading, Notice } from "@/components/site/ui";
import { CV_TEMPLATES, type Cv, applyDraft, cvSchema, cvSections, cvWriteInputSchema, emptyCv, emptyEducation, emptyExperience, toWriteInput } from "@/lib/cv";
import { getCvQuota, writeCvWithAi } from "@/lib/cv.functions";
import { UserError, errorMessage, slugify } from "@/lib/format";
import { meQuery } from "@/lib/queries";
import { pageHead, siteUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";

const STORE = "dm_cv_v1";

export const Route = createFileRoute("/generateur-cv")({
  head: () => pageHead("Générateur de CV gratuit avec IA", "Créez votre CV en français : remplissez vos informations, laissez l’IA rédiger les textes, puis téléchargez un PDF. Gratuit et sans filigrane.", {
    path: "/generateur-cv",
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Générateur de CV DigitalMarket",
      url: siteUrl("/generateur-cv"),
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "fr",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    }],
  }),
  component: CvPage,
});

const startCv = (): Cv => ({ ...emptyCv(), experiences: [emptyExperience()], education: [emptyEducation()] });

function CvPage() {
  // Le brouillon vit dans ce navigateur : il n'est lu qu'une fois la page affichée.
  const [cv, setCv] = useState<Cv | null>(null);
  useEffect(() => {
    let saved: Cv | null = null;
    try {
      const parsed = cvSchema.safeParse(JSON.parse(localStorage.getItem(STORE) ?? "null"));
      if (parsed.success) saved = parsed.data;
    } catch {
      saved = null;
    }
    setCv(saved ?? startCv());
  }, []);
  return (
    <>
      <section className="bg-night text-night-foreground">
        <div className="shell py-10 md:py-14">
          <h1 className="max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">Votre CV en français, prêt à envoyer.</h1>
          <p className="mt-4 max-w-2xl text-lg text-night-muted">Notez votre parcours, l’IA le met en forme, vous téléchargez le PDF. C’est gratuit.</p>
        </div>
      </section>
      {cv ? <Workshop cv={cv} setCv={setCv} /> : <div className="min-h-[60vh]"><Loading /></div>}
    </>
  );
}

function Workshop({ cv, setCv }: { cv: Cv; setCv: (cv: Cv) => void }) {
  const queryClient = useQueryClient();
  const { data: me, isPending: meLoading } = useQuery(meQuery);
  const loadQuota = useServerFn(getCvQuota);
  const write = useServerFn(writeCvWithAi);
  const [offer, setOffer] = useState("");
  const [before, setBefore] = useState<Cv | null>(null);
  const [view, setView] = useState<"form" | "preview">("form");
  const quotaKey = ["cv-quota", me?.id];
  const quota = useQuery({ queryKey: quotaKey, queryFn: () => loadQuota(), enabled: Boolean(me) });

  const change = (next: Cv) => {
    setCv(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      // Navigation privée ou espace plein : le CV reste utilisable tant que la page est ouverte.
    }
  };

  const ai = useMutation({
    mutationFn: async () => {
      const input = cvWriteInputSchema.safeParse(toWriteInput(cv, offer));
      if (!input.success) throw new UserError("Indiquez le poste recherché et au moins une expérience, une formation ou une compétence.");
      const res = await write({ data: input.data });
      if (!res.ok) throw new UserError(res.error);
      return res.draft;
    },
    onSuccess: (draft) => {
      setBefore(cv);
      change(applyDraft(cv, draft));
      toast.success("Votre CV est rédigé. Relisez-le avant de le télécharger.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: quotaKey }),
  });

  const pdf = useMutation({
    mutationFn: async () => {
      const { buildCvPdf } = await import("@/lib/cv-pdf");
      const bytes = await buildCvPdf(cv);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `cv-${slugify(cv.fullName.replace(/œ/gi, "oe").replace(/æ/gi, "ae")) || "digitalmarket"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    },
    onError: (e) => {
      console.error("[cv-pdf]", e);
      toast.error("Le PDF n’a pas pu être créé. Vérifiez votre connexion, puis réessayez.");
    },
  });
  const ready = Boolean(cv.fullName.trim()) && cvSections(cv).length > 0;
  const left = quota.data?.userLeft ?? 0;

  return (
    <div className="shell py-8 md:py-12">
      <div className="mb-6 grid grid-cols-2 gap-2 lg:hidden" role="group" aria-label="Affichage">
        <Button type="button" variant={view === "form" ? "default" : "outline"} aria-pressed={view === "form"} onClick={() => setView("form")}>Remplir</Button>
        <Button type="button" variant={view === "preview" ? "default" : "outline"} aria-pressed={view === "preview"} onClick={() => setView("preview")}>Voir le CV</Button>
      </div>
      <div className="grid gap-10 lg:grid-cols-2">
        <div className={cn("min-w-0 space-y-8", view === "preview" && "hidden lg:block")}>
          <CvForm cv={cv} onChange={change} disabled={ai.isPending} />

          <section className="rounded-lg bg-accent p-5" aria-labelledby="cv-ia">
            <h2 id="cv-ia" className="text-xl font-extrabold">Laissez l’IA rédiger</h2>
            <p className="mt-2 text-sm">Elle écrit la présentation, clarifie vos missions et trie vos compétences. Vos postes, employeurs, dates et diplômes ne changent pas.</p>
            <div className="mt-4">
              <Field label="Offre d’emploi visée (facultatif)" hint="Collez le texte de l’annonce pour adapter votre CV.">
                {(id) => <Textarea id={id} className="bg-card" rows={4} maxLength={4000} disabled={ai.isPending} value={offer} onChange={(e) => setOffer(e.target.value)} />}
              </Field>
            </div>
            {me ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button type="button" size="lg" disabled={ai.isPending || !quota.data || left === 0 || !quota.data.siteOpen} onClick={() => ai.mutate()}>
                  {ai.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
                  {ai.isPending ? "Rédaction en cours…" : "Rédiger mon CV avec l’IA"}
                </Button>
                {before && !ai.isPending && <Button type="button" variant="ghost" onClick={() => { change(before); setBefore(null); }}><Undo2 /> Revenir à mon texte</Button>}
                <p className="w-full text-sm text-muted-foreground" role="status">
                  {ai.isPending ? "Gardez cette page ouverte, cela prend moins d’une minute."
                    : quota.isError ? "La rédaction par IA est momentanément indisponible."
                    : !quota.data ? "Vérification…"
                    : !quota.data.siteOpen ? "La rédaction par IA est complète pour ce mois-ci. Vous pouvez toujours remplir et télécharger votre CV."
                    : left === 0 ? "Vous avez utilisé votre rédaction gratuite. Votre CV reste modifiable et téléchargeable."
                    : "Une rédaction gratuite par personne : complétez votre CV avant de la lancer."}
                </p>
              </div>
            ) : (
              !meLoading && (
                <div className="mt-4">
                  <Button asChild size="lg"><Link to="/auth" search={{ redirect: "/generateur-cv" }}>Me connecter pour utiliser l’IA</Link></Button>
                  <p className="mt-2 text-sm text-muted-foreground">Le compte est gratuit et donne droit à une rédaction par IA. Ce que vous avez saisi vous attendra ici. Sans compte, vous pouvez remplir et télécharger votre CV vous-même.</p>
                </div>
              )
            )}
            {ai.error && <p role="alert" className="mt-3 text-sm font-medium text-destructive">{errorMessage(ai.error)}</p>}
          </section>
        </div>

        <div className={cn("min-w-0", view === "form" && "hidden lg:block")}>
          <div className="space-y-4 lg:sticky lg:top-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2" role="group" aria-label="Modèle de CV">
                {CV_TEMPLATES.map((t) => (
                  <Button key={t.value} type="button" size="sm" variant={cv.template === t.value ? "secondary" : "ghost"} aria-pressed={cv.template === t.value} onClick={() => change({ ...cv, template: t.value })}>{t.label}</Button>
                ))}
              </div>
              <Button type="button" disabled={!ready || pdf.isPending || ai.isPending} onClick={() => pdf.mutate()}>
                {pdf.isPending ? <Loader2 className="animate-spin" /> : <Download />} Télécharger le PDF
              </Button>
            </div>
            {!ready && <p className="text-sm text-muted-foreground">Indiquez votre nom et au moins une rubrique pour télécharger le PDF.</p>}
            <div className="lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto" tabIndex={0} role="region" aria-label="Aperçu du CV"><CvPreview cv={cv} /></div>
          </div>
        </div>
      </div>

      <div className="mt-12 space-y-4 border-t pt-8">
        <Notice>
          <strong>Relisez toujours votre CV.</strong> L’IA peut se tromper : vous restez responsable de ce que vous envoyez. Votre brouillon est enregistré dans ce navigateur. Quand vous lancez l’IA, votre parcours lui est transmis, et une copie peut rester dans ses journaux techniques. Il est envoyé sans votre nom, votre e-mail, votre téléphone ni votre ville. N’ajoutez pas ces informations dans les autres champs.{" "}
          <Link to="/confidentialite" className="font-medium text-primary underline">En savoir plus</Link>
        </Notice>
        <Confirm title="Effacer ce CV ?" text="Toutes les informations saisies seront supprimées de ce navigateur." action="Effacer" trigger={<Button type="button" variant="outline" disabled={ai.isPending}>Effacer mon CV de ce navigateur</Button>} onConfirm={() => { localStorage.removeItem(STORE); setBefore(null); setOffer(""); setCv(startCv()); setView("form"); }} />
      </div>
    </div>
  );
}
