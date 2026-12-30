import { useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_GEMINI_MODEL } from "@/lib/ai-studio.types";
import { type ArticleDraft, FACT_STATUS, NEWS_NAME, WORKFLOW, articlePath, countWords, readingMinutes, removeSource, sourceWarnings, splitSections, replaceSection, toMarkdown } from "@/lib/articles";
import { type DuplicateHit, analyzeSources, articleAiAction, findDuplicates } from "@/lib/articles.functions";
import { saveArticle } from "@/lib/article-store";
import { errorMessage, formatDateTime, slugify, UserError } from "@/lib/format";
import { meQuery, topicsQuery } from "@/lib/queries";
import { suggestSeo } from "@/lib/seo-center.functions";
import { ArticleCover, useCoverPreview } from "./article-cover";
import { Confirm } from "./confirm";
import { GuideArticleView } from "./guide-content";
import { SerpPreview } from "./serp-preview";
import { Choice, Field, Notice, Pill } from "./ui";
import { Toggle } from "./product-editor";

type View = "texte" | "sources" | "image" | "seo" | "apercu" | "journal";
const VIEWS: { id: View; label: string }[] = [
  { id: "texte", label: "Texte" }, { id: "sources", label: "Sources et faits" }, { id: "image", label: "Image" },
  { id: "seo", label: "SEO" }, { id: "apercu", label: "Aperçu" }, { id: "journal", label: "Journal" },
];
const ACTIONS: Record<string, string> = { creation: "Création", modification: "Modification", publication: "Publication", depublication: "Retrait du site" };
const FIELD_LABELS: Record<string, string> = { title: "titre", excerpt: "chapô", body: "texte", sources: "sources", key_facts: "faits clés", timeline: "chronologie", faq: "questions", slug: "adresse", meta_title: "titre SEO", meta_description: "description SEO", primary_keyword: "mot-clé", secondary_keywords: "mots-clés secondaires", internal_links: "liens internes", cover_path: "image", cover_image_alt: "description de l’image", author_name: "auteur", topic_id: "thème", workflow_status: "statut", is_published: "mise en ligne", section: "rubrique" };

export interface ArticleEditorProps {
  initial: ArticleDraft;
  isNew: boolean;
  onSaved: (saved: ArticleDraft) => void;
}
export function ArticleEditor({ initial, isNew, onSaved }: ArticleEditorProps) {
  const qc = useQueryClient();
  // L'identifiant est fixé dès l'ouverture : une image peut être importée avant le premier enregistrement.
  const [d, setD] = useState<ArticleDraft>(() => ({ ...initial, id: initial.id ?? crypto.randomUUID() }));
  const [dirty, setDirty] = useState(isNew && initial.body !== "");
  const [stored, setStored] = useState(!isNew);
  const [view, setView] = useState<View>("texte");
  const [mobile, setMobile] = useState(false);
  const [dups, setDups] = useState<DuplicateHit[] | null>(null);
  const { data: me } = useQuery(meQuery);
  const { data: topics = [] } = useQuery(topicsQuery);
  const check = useServerFn(findDuplicates);
  const seo = useServerFn(suggestSeo);
  const cover = useCoverPreview(d.coverPath, d.coverImageUrl);
  const patch = (p: Partial<ArticleDraft>) => { setD((x) => ({ ...x, ...p })); setDirty(true); };
  const blocker = useBlocker({ shouldBlockFn: () => dirty, enableBeforeUnload: dirty, withResolver: true });
  const admin = me?.isAdmin ?? false;
  const locked = d.isPublished && !admin;

  const save = useMutation({
    mutationFn: (status: string) => saveArticle(d, !stored, status),
    onSuccess: async (saved, status) => {
      const was = d.isPublished;
      setD(saved);
      setDirty(false);
      setStored(true);
      toast.success(status === "published" ? (was ? "Modifications en ligne" : "Article publié") : was ? "Article retiré du site" : "Article enregistré");
      void seo({ data: { path: articlePath(saved.section, saved.slug), auto: true } }).then((r) => {
        if (!r.message) return;
        if (r.ok) toast.info(r.message);
        void qc.invalidateQueries({ queryKey: ["admin", "seo"] });
      }, () => undefined);
      await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === "public" || q.queryKey[0] === "admin" });
      onSaved(saved);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const compare = useMutation({
    mutationFn: () => check({ data: { title: d.title.slice(0, 300), keyword: d.primaryKeyword, urls: d.sources.map((s) => s.url), excludeId: d.id } }),
    onSuccess: setDups,
    onError: (e) => toast.error(errorMessage(e)),
  });

  const missing = d.section === "actualite" ? [!d.topicId && "le thème", !d.authorName.trim() && "l’auteur", !d.excerpt.trim() && "le chapô", d.sources.length === 0 && "une source"].filter(Boolean) : [];
  const alerts = [...new Set([...d.notes.warnings, ...sourceWarnings(d.sources)])];
  const download = () => {
    const url = URL.createObjectURL(new Blob([toMarkdown(d)], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(d.slug || d.title) || "article"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const state = WORKFLOW.find((w) => w.value === d.workflowStatus) ?? WORKFLOW[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={state.tone}>{state.label}</Pill>
        {dirty && <Pill tone="warning">Modifications non enregistrées</Pill>}
        {d.aiGenerated && <Pill tone="info">Rédigé avec l’IA</Pill>}
        <span className="text-sm text-muted-foreground">{countWords(d.body)} mots, {readingMinutes(`${d.excerpt} ${d.body}`)} min de lecture</span>
      </div>
      {locked && <Notice>Cet article est en ligne : seul un administrateur peut le modifier.</Notice>}
      {d.notes.contradictions.length > 0 && <Notice tone="warning"><p className="font-bold">Les sources se contredisent</p><ul className="mt-1 list-disc pl-4">{d.notes.contradictions.map((c) => <li key={c}>{c}</li>)}</ul></Notice>}
      {alerts.length > 0 && <Notice tone="warning"><p className="font-bold">À vérifier avant publication</p><ul className="mt-1 list-disc pl-4">{alerts.map((w) => <li key={w}>{w}</li>)}</ul></Notice>}

      <div className="flex gap-1.5 overflow-x-auto border-b pb-2" role="tablist" aria-label="Parties de l’article">
        {VIEWS.map((v) => <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} className={`min-h-11 shrink-0 rounded-md px-3 text-sm font-medium ${view === v.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}>{v.label}</button>)}
      </div>

      <fieldset disabled={locked || save.isPending} className="min-w-0 space-y-6">
        {view === "texte" && <TextView d={d} patch={patch} topics={topics} />}
        {view === "sources" && <SourcesView d={d} patch={patch} />}
        {view === "image" && <ArticleCover guideId={d.id!} value={d} onChange={patch} imagePrompt={d.notes.imagePrompt} visualIdeas={d.notes.visualIdeas} searchHint={d.primaryKeyword} />}
        {view === "seo" && <SeoView d={d} patch={patch} cover={cover} />}
      </fieldset>
      {view === "apercu" && (
        <div className="space-y-4">
          <div className="flex gap-2"><Button type="button" size="sm" variant={mobile ? "outline" : "default"} onClick={() => setMobile(false)}>Ordinateur</Button><Button type="button" size="sm" variant={mobile ? "default" : "outline"} onClick={() => setMobile(true)}>Téléphone</Button></div>
          <div className={`rounded-lg border bg-background p-5 ${mobile ? "max-w-[24rem]" : ""}`}>
            <GuideArticleView preview title={d.title} excerpt={d.excerpt} body={d.body} publishedAt={d.publishedAt} updatedAt={d.contentUpdatedAt} authorName={d.authorName} minutes={readingMinutes(`${d.excerpt} ${d.body}`)} coverImageUrl={cover} coverImageAlt={d.coverImageAlt} coverCaption={d.coverCaption} coverCredit={[d.coverCredit, d.coverLicense].filter(Boolean).join(", ")} coverSourceUrl={d.coverSourceUrl} sources={d.sources} keyFacts={d.keyFacts} timeline={d.timeline} faq={d.faq} internalLinks={d.internalLinks} />
          </div>
        </div>
      )}
      {view === "journal" && (stored ? <Journal id={d.id!} locked={locked} onRestore={(p) => { patch(p); setView("texte"); toast.info("Ancienne version reprise dans l’éditeur. Enregistrez pour la garder."); }} /> : <p className="text-sm text-muted-foreground">Le journal commence au premier enregistrement.</p>)}

      <div className="space-y-4 border-t pt-6">
        {dups && (dups.length ? <Notice tone="warning"><p className="font-bold">Articles proches déjà présents</p><ul className="mt-1 list-disc pl-4">{dups.map((h) => <li key={h.id}>« {h.title} » {h.reason}</li>)}</ul></Notice> : <Notice>Aucun article proche trouvé sur le site.</Notice>)}
        {!d.isPublished && missing.length > 0 && <p className="text-sm text-muted-foreground">Pour publier, il manque : {missing.join(", ")}.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" disabled={locked || save.isPending} onClick={() => save.mutate(d.isPublished ? "published" : d.workflowStatus)}>{save.isPending && <Loader2 className="animate-spin" />}Enregistrer</Button>
          {!d.isPublished && <div className="w-44"><Choice label="Statut" value={d.workflowStatus} onChange={(workflowStatus) => patch({ workflowStatus })} options={WORKFLOW.filter((w) => w.value !== "published")} /></div>}
          <Button type="button" variant="outline" disabled={compare.isPending || !d.title.trim()} onClick={() => compare.mutate()}>{compare.isPending ? "Comparaison…" : "Chercher les doublons"}</Button>
          <Button type="button" variant="outline" onClick={download}><Download /> Exporter</Button>
          {admin && (d.isPublished ? (
            <Confirm title="Retirer cet article du site ?" text="Il redevient un brouillon. Sa date de première publication est conservée." action="Retirer du site" onConfirm={() => save.mutate("draft")} trigger={<Button type="button" variant="outline" disabled={save.isPending}>Retirer du site</Button>} />
          ) : (
            <Confirm title="Publier cet article ?" text={`Vous confirmez l’avoir relu et avoir vérifié ses sources et son image. Il sera visible par tous dans « ${d.section === "actualite" ? NEWS_NAME : "Guides"} ».`} action="Publier" onConfirm={() => save.mutate("published")} trigger={<Button type="button" variant="secondary" disabled={save.isPending || missing.length > 0}>Publier</Button>} />
          ))}
          {d.isPublished && <Button asChild variant="ghost"><a href={articlePath(d.section, d.slug)} target="_blank" rel="noreferrer">Voir la page</a></Button>}
        </div>
      </div>
      {blocker.status === "blocked" && (
        <div role="alertdialog" aria-label="Modifications non enregistrées" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg rounded-lg border bg-card p-5 shadow-lg">
          <p className="font-bold">Quitter sans enregistrer ?</p>
          <p className="mt-1 text-sm text-muted-foreground">Vos dernières modifications seront perdues.</p>
          <div className="mt-4 flex gap-2"><Button type="button" onClick={() => blocker.reset()}>Rester</Button><Button type="button" variant="outline" onClick={() => blocker.proceed()}>Quitter</Button></div>
        </div>
      )}
    </div>
  );
}

type Part = { d: ArticleDraft; patch: (p: Partial<ArticleDraft>) => void };

/** Relit les sources citées : leur texte n'est jamais conservé dans la base. */
function useArticleAi(d: ArticleDraft) {
  const read = useServerFn(analyzeSources);
  const run = useServerFn(articleAiAction);
  return async (action: "section" | "variants", heading = "", instruction = "") => {
    const list = action === "section" && d.sources.length ? await read({ data: { urls: d.sources.slice(0, 6).map((s) => s.url) } }) : [];
    // Une source illisible décalerait la numérotation des renvois : dans ce cas, aucune n'est transmise.
    const complete = list.length === d.sources.length && list.every((s) => s.ok);
    const sources = complete ? list.map((s, i) => ({ ...d.sources[i]!, text: s.text })) : [];
    const res = await run({ data: { model: DEFAULT_GEMINI_MODEL, action, title: d.title, body: d.body, heading, instruction, sources } });
    if (!res.ok || !res.data) throw new UserError(res.error ?? "L’IA n’a pas répondu.");
    return { ...res.data, notice: res.notice ?? (action === "section" && d.sources.length && !complete ? "Une source n’a pas pu être relue : la section garde seulement les faits déjà écrits." : "") };
  };
}

function TextView({ d, patch, topics }: Part & { topics: { id: string; name: string }[] }) {
  const ai = useArticleAi(d);
  const sections = splitSections(d.body).filter((s) => s.heading);
  const [heading, setHeading] = useState("");
  const [instruction, setInstruction] = useState("");
  const current = sections.some((s) => s.heading === heading) ? heading : (sections[0]?.heading ?? "");
  const rewrite = useMutation({
    mutationFn: () => ai("section", current, instruction),
    onSuccess: (r) => { if (r.text) patch({ body: replaceSection(d.body, current, r.text) }); toast.success(r.notice || "Section réécrite. Relisez-la avant d’enregistrer."); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const variants = useMutation({ mutationFn: () => ai("variants"), onError: (e) => toast.error(errorMessage(e)) });
  const v = variants.data?.variants;
  const options = (label: string, list: string[], apply: (s: string) => void) => (
    <div><p className="text-sm font-bold">{label}</p><ul className="mt-2 space-y-2">{list.map((x) => <li key={x}><button type="button" onClick={() => { apply(x); toast.success("Proposition reprise"); }} className="w-full rounded-md border bg-card p-3 text-left text-sm hover:border-primary">{x}</button></li>)}</ul></div>
  );
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Rubrique">{(id) => <Choice id={id} value={d.section} onChange={(x) => { if (!d.isPublished) patch({ section: x === "guide" ? "guide" : "actualite" }); else toast.error("Retirez l’article du site avant de changer sa rubrique."); }} options={[{ value: "actualite", label: NEWS_NAME }, { value: "guide", label: "Guides" }]} />}</Field>
        {d.section === "actualite" && <Field label="Thème">{(id) => <Choice id={id} value={d.topicId ?? ""} onChange={(topicId) => patch({ topicId })} options={topics.map((t) => ({ value: t.id, label: t.name }))} />}</Field>}
        <Field label="Auteur" hint="Nom réel de la personne qui signe, ou « La rédaction de DigitalMarket ».">{(id) => <Input id={id} maxLength={120} value={d.authorName} onChange={(e) => patch({ authorName: e.target.value })} />}</Field>
        <Field label="Adresse de la page" hint={articlePath(d.section, slugify(d.slug || d.title) || "…")}>{(id) => <Input id={id} maxLength={80} value={d.slug} onChange={(e) => patch({ slug: e.target.value })} />}</Field>
      </div>
      <Field label="Titre">{(id) => <Input id={id} maxLength={140} value={d.title} onChange={(e) => patch({ title: e.target.value })} />}</Field>
      <Field label="Chapô" hint="Résumé affiché sous le titre et dans les listes.">{(id) => <Textarea id={id} rows={3} maxLength={300} value={d.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />}</Field>
      <Field label="Texte" hint="« ## » pour un titre, « ### » pour un sous-titre, [1] pour renvoyer à la source 1.">{(id) => <Textarea id={id} rows={20} maxLength={30000} className="font-mono text-sm" value={d.body} onChange={(e) => patch({ body: e.target.value })} />}</Field>
      {sections.length > 0 && (
        <section className="space-y-3 rounded-lg bg-secondary p-4">
          <h3 className="font-bold">Réécrire une section avec l’IA</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice label="Section" value={current} onChange={setHeading} options={[...new Set(sections.map((s) => s.heading))].map((h) => ({ value: h, label: h }))} />
            <Input aria-label="Demande pour cette section" placeholder="Demande : plus court, plus concret…" maxLength={300} className="bg-card" value={instruction} onChange={(e) => setInstruction(e.target.value)} />
          </div>
          <Button type="button" variant="outline" disabled={rewrite.isPending} onClick={() => rewrite.mutate()}>{rewrite.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}{rewrite.isPending ? "Réécriture en cours…" : "Réécrire cette section"}</Button>
        </section>
      )}
      <section className="space-y-4">
        <Button type="button" variant="outline" disabled={variants.isPending || d.body.trim().length < 50} onClick={() => variants.mutate()}>{variants.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}{variants.isPending ? "Recherche en cours…" : "Proposer titres, chapôs, descriptions et textes d’image"}</Button>
        {v && <div className="grid gap-5 rounded-lg bg-secondary p-4 md:grid-cols-2">
          {options("Titres", v.titles, (title) => patch({ title }))}
          {options("Chapôs", v.excerpts, (excerpt) => patch({ excerpt }))}
          {options("Descriptions SEO", v.metaDescriptions, (metaDescription) => patch({ metaDescription }))}
          {options("Textes alternatifs", v.alts, (coverImageAlt) => patch({ coverImageAlt }))}
          {v.imagePrompt && options("Consigne d’illustration", [v.imagePrompt], (imagePrompt) => patch({ notes: { ...d.notes, imagePrompt } }))}
        </div>}
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">Questions fréquentes</h3><Button type="button" size="sm" variant="outline" disabled={d.faq.length >= 8} onClick={() => patch({ faq: [...d.faq, { question: "", answer: "" }] })}><Plus /> Ajouter</Button></div>
        {d.faq.map((f, i) => (
          <div key={i} className="space-y-2 rounded-lg border p-3">
            <div className="flex gap-2"><Input aria-label={`Question ${i + 1}`} maxLength={240} value={f.question} onChange={(e) => patch({ faq: d.faq.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)) })} /><Button type="button" size="icon" variant="ghost" aria-label={`Supprimer la question ${i + 1}`} onClick={() => patch({ faq: d.faq.filter((_, j) => j !== i) })}><Trash2 /></Button></div>
            <Textarea aria-label={`Réponse ${i + 1}`} rows={2} maxLength={1200} value={f.answer} onChange={(e) => patch({ faq: d.faq.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)) })} />
          </div>
        ))}
      </section>
    </>
  );
}

const refsText = (n: number[]) => n.join(", ");
const parseRefs = (s: string, max: number) => [...new Set(s.split(/[^\d]+/).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= max))];
function RefsInput({ value, max, label, onChange }: { value: number[]; max: number; label: string; onChange: (n: number[]) => void }) {
  const [raw, setRaw] = useState(refsText(value));
  const shown = refsText(parseRefs(raw, max)) === refsText(value) ? raw : refsText(value);
  return <Input aria-label={label} placeholder="Sources : 1, 2" className="sm:w-32" value={shown} onChange={(e) => { setRaw(e.target.value); onChange(parseRefs(e.target.value, max)); }} />;
}

function SourcesView({ d, patch }: Part) {
  const [url, setUrl] = useState("");
  const read = useServerFn(analyzeSources);
  const add = useMutation({
    mutationFn: async () => {
      if (d.sources.length >= 20) throw new UserError("Vingt sources au maximum.");
      const [s] = await read({ data: { urls: [url.trim()] } });
      if (!s) throw new UserError("Cette page n’a pas pu être lue.");
      if (d.sources.some((x) => x.url === s.url)) throw new UserError("Cette source est déjà dans la liste.");
      if (!s.ok && !s.domain) throw new UserError(s.problem);
      return s;
    },
    onSuccess: (s) => {
      patch({ sources: [...d.sources, { url: s.url, title: s.title, author: s.author, publishedAt: s.publishedAt, domain: s.domain, official: false }] });
      setUrl("");
      if (s.ok) toast.success("Source ajoutée");
      else toast.warning(`Lien ajouté sans lecture automatique : ${s.problem}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const set = (i: number, p: Partial<ArticleDraft["sources"][number]>) => patch({ sources: d.sources.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  return (
    <>
      <section className="space-y-4">
        <h3 className="text-lg font-bold">Sources</h3>
        <ol className="space-y-3">
          {d.sources.map((s, i) => (
            <li key={`${s.url}-${i}`} className="space-y-3 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words text-sm"><strong>{i + 1}. {s.domain}</strong><a href={s.url} target="_blank" rel="noreferrer" className="block break-all text-primary hover:underline">{s.url}</a></p>
                <Button type="button" size="icon" variant="ghost" aria-label={`Supprimer la source ${i + 1}`} onClick={() => { patch(removeSource(d, i)); toast.info("Source retirée : les renvois du texte ont été renumérotés."); }}><Trash2 /></Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label={`Titre de la source ${i + 1}`} maxLength={300} value={s.title} onChange={(e) => { if (e.target.value.trim()) set(i, { title: e.target.value }); }} />
                <Input aria-label={`Auteur de la source ${i + 1}`} placeholder="Auteur, s’il est indiqué" maxLength={200} value={s.author} onChange={(e) => set(i, { author: e.target.value })} />
                <Input aria-label={`Date de la source ${i + 1}`} type="date" value={s.publishedAt.slice(0, 10)} onChange={(e) => set(i, { publishedAt: e.target.value ? `${e.target.value}T12:00:00.000Z` : "" })} />
                <Toggle label="Source officielle" checked={s.official} onChange={(official) => set(i, { official })} />
              </div>
            </li>
          ))}
        </ol>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate(); }}>
          <Input type="url" aria-label="Lien d’une nouvelle source" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button type="submit" variant="outline" disabled={add.isPending || !url.trim()}>{add.isPending ? "Lecture…" : "Ajouter"}</Button>
        </form>
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">Faits clés</h3><Button type="button" size="sm" variant="outline" disabled={d.keyFacts.length >= 12} onClick={() => patch({ keyFacts: [...d.keyFacts, { text: "", status: "rapporte", sources: [] }] })}><Plus /> Ajouter</Button></div>
        <p className="text-sm text-muted-foreground">« Confirmé » demande une source officielle ou deux sites différents.</p>
        {d.keyFacts.map((f, i) => {
          const upd = (p: Partial<typeof f>) => patch({ keyFacts: d.keyFacts.map((x, j) => (j === i ? { ...x, ...p } : x)) });
          return (
            <div key={i} className="space-y-2 rounded-lg border p-3">
              <Textarea aria-label={`Fait ${i + 1}`} rows={2} maxLength={500} value={f.text} onChange={(e) => upd({ text: e.target.value })} />
              <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[12rem_auto_auto] sm:justify-start">
                <Choice label={`Fiabilité du fait ${i + 1}`} value={f.status} onChange={(x) => upd({ status: x as typeof f.status })} options={Object.entries(FACT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
                <RefsInput label={`Sources du fait ${i + 1}`} value={f.sources} max={d.sources.length} onChange={(sources) => upd({ sources })} />
                <Button type="button" size="icon" variant="ghost" aria-label={`Supprimer le fait ${i + 1}`} onClick={() => patch({ keyFacts: d.keyFacts.filter((_, j) => j !== i) })}><Trash2 /></Button>
              </div>
            </div>
          );
        })}
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">Chronologie</h3><Button type="button" size="sm" variant="outline" disabled={d.timeline.length >= 12} onClick={() => patch({ timeline: [...d.timeline, { date: "", text: "", sources: [] }] })}><Plus /> Ajouter</Button></div>
        {d.timeline.map((t, i) => {
          const upd = (p: Partial<typeof t>) => patch({ timeline: d.timeline.map((x, j) => (j === i ? { ...x, ...p } : x)) });
          return (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-3 sm:grid-cols-[10rem_1fr_auto_auto]">
              <Input aria-label={`Date ${i + 1}`} placeholder="12 mars 2026" maxLength={60} value={t.date} onChange={(e) => upd({ date: e.target.value })} />
              <Input aria-label={`Événement ${i + 1}`} maxLength={300} value={t.text} onChange={(e) => upd({ text: e.target.value })} />
              <RefsInput label={`Sources de l’événement ${i + 1}`} value={t.sources} max={d.sources.length} onChange={(sources) => upd({ sources })} />
              <Button type="button" size="icon" variant="ghost" aria-label={`Supprimer l’événement ${i + 1}`} onClick={() => patch({ timeline: d.timeline.filter((_, j) => j !== i) })}><Trash2 /></Button>
            </div>
          );
        })}
      </section>
    </>
  );
}

function SeoView({ d, patch, cover }: Part & { cover: string }) {
  const [words, setWords] = useState(d.secondaryKeywords.join(", "));
  const [link, setLink] = useState({ label: "", path: "" });
  return (
    <>
      <SerpPreview title={d.metaTitle || d.title} description={d.metaDescription || d.excerpt} path={articlePath(d.section, slugify(d.slug || d.title))} image={cover} />
      <Field label={`Titre SEO (${(d.metaTitle || d.title).length} caractères)`} hint="Vide : le titre de l’article est utilisé. Idéal : 50 à 60 caractères.">{(id) => <Input id={id} maxLength={75} value={d.metaTitle} onChange={(e) => patch({ metaTitle: e.target.value })} />}</Field>
      <Field label={`Description SEO (${(d.metaDescription || d.excerpt).length} caractères)`} hint="Vide : le chapô est utilisé. Idéal : 130 à 160 caractères.">{(id) => <Textarea id={id} rows={3} maxLength={170} value={d.metaDescription} onChange={(e) => patch({ metaDescription: e.target.value })} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mot-clé principal">{(id) => <Input id={id} maxLength={100} value={d.primaryKeyword} onChange={(e) => patch({ primaryKeyword: e.target.value })} />}</Field>
        <Field label="Mots-clés secondaires" hint="Cinq au maximum, séparés par des virgules.">{(id) => <Input id={id} maxLength={420} value={words} onChange={(e) => { setWords(e.target.value); patch({ secondaryKeywords: e.target.value.split(",").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 5) }); }} />}</Field>
      </div>
      <section className="space-y-3">
        <h3 className="text-lg font-bold">Liens vers d’autres pages du site</h3>
        <ul className="space-y-2">{d.internalLinks.map((l, i) => <li key={`${l.path}-${i}`} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"><span className="min-w-0 break-words"><strong>{l.label}</strong> {l.path}</span><Button type="button" size="icon" variant="ghost" aria-label={`Retirer le lien ${l.label}`} onClick={() => patch({ internalLinks: d.internalLinks.filter((_, j) => j !== i) })}><Trash2 /></Button></li>)}</ul>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input aria-label="Texte du lien" placeholder="Texte du lien" maxLength={140} value={link.label} onChange={(e) => setLink({ ...link, label: e.target.value })} />
          <Input aria-label="Adresse interne" placeholder="/catalogue" maxLength={240} value={link.path} onChange={(e) => setLink({ ...link, path: e.target.value })} />
          <Button type="button" variant="outline" disabled={link.label.trim().length < 2 || !/^\/(?![/\\])/.test(link.path)} onClick={() => { patch({ internalLinks: [...d.internalLinks, { label: link.label.trim(), path: link.path.trim() }] }); setLink({ label: "", path: "" }); }}>Ajouter</Button>
        </div>
      </section>
      <Toggle label="Masquer cette page aux moteurs de recherche" checked={d.noindex} onChange={(noindex) => patch({ noindex })} />
    </>
  );
}

function Journal({ id, locked, onRestore }: { id: string; locked: boolean; onRestore: (p: Pick<ArticleDraft, "title" | "excerpt" | "body">) => void }) {
  const query = useQuery({
    queryKey: ["admin", "article-journal", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("article_revisions").select("id, actor_id, action, fields, previous, created_at").eq("guide_id", id).order("created_at", { ascending: false }).order("id").limit(50);
      if (error) throw error;
      const ids = [...new Set(data.map((r) => r.actor_id).filter((x): x is string => x !== null))];
      const names = ids.length ? ((await supabase.from("profiles").select("id, display_name, email").in("id", ids)).data ?? []) : [];
      return data.map((r) => { const who = names.find((n) => n.id === r.actor_id); return { ...r, who: who ? who.display_name || who.email : "Membre de l’équipe" }; });
    },
  });
  if (!query.data?.length) return <p className="text-sm text-muted-foreground">{query.isLoading ? "Chargement…" : "Aucune modification enregistrée depuis la création du journal."}</p>;
  return (
    <ul className="divide-y border-y">
      {query.data.map((r) => {
        const old = r.previous as { title?: unknown; excerpt?: unknown; body?: unknown } | null;
        const label = r.action.startsWith("statut:") ? `Statut : ${WORKFLOW.find((w) => w.value === r.action.slice(7))?.label ?? r.action.slice(7)}` : (ACTIONS[r.action] ?? r.action);
        return (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0"><p className="font-bold">{label}</p><p className="text-muted-foreground">{formatDateTime(r.created_at)}, {r.who}{r.fields.length > 0 && ` : ${r.fields.map((f) => FIELD_LABELS[f] ?? f).join(", ")}`}</p></div>
            {!locked && old && typeof old.title === "string" && typeof old.body === "string" && <Button type="button" size="sm" variant="outline" onClick={() => onRestore({ title: old.title as string, excerpt: typeof old.excerpt === "string" ? old.excerpt : "", body: old.body as string })}>Reprendre la version d’avant</Button>}
          </li>
        );
      })}
    </ul>
  );
}
