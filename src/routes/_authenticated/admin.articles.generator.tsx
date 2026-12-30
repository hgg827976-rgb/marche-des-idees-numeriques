import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArticleEditor } from "@/components/site/article-editor";
import { Confirm } from "@/components/site/confirm";
import { Choice, Field, Notice, PageTitle, Pill } from "@/components/site/ui";
import { DEFAULT_GEMINI_MODEL, GEMINI_MODELS, type GeminiModel } from "@/lib/ai-studio.types";
import { type ArticleDraft, EMPTY_ARTICLE, type ExtractedSource, NEWS_FORMATS, type NewsInput, sourceWarnings } from "@/lib/articles";
import { type DuplicateHit, analyzeSources, findDuplicates, generateNewsArticle } from "@/lib/articles.functions";
import { errorMessage, formatDate, UserError } from "@/lib/format";
import { meQuery, topicsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/articles/generator")({ component: Generator });
const splitUrls = (s: string) => [...new Set(s.split(/[\s,;]+/).map((u) => u.trim()).filter(Boolean))];

function Generator() {
  const navigate = Route.useNavigate();
  const { data: me } = useQuery(meQuery);
  const { data: topics = [] } = useQuery(topicsQuery);
  const [raw, setRaw] = useState("");
  const [sources, setSources] = useState<ExtractedSource[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [format, setFormat] = useState<NewsInput["format"]>("article");
  const [model, setModel] = useState<GeminiModel>(DEFAULT_GEMINI_MODEL);
  const [topicId, setTopicId] = useState("");
  const [angle, setAngle] = useState("");
  const [audience, setAudience] = useState("Grand public francophone");
  const [draft, setDraft] = useState<{ key: number; value: ArticleDraft } | null>(null);
  const read = useServerFn(analyzeSources);
  const write = useServerFn(generateNewsArticle);
  const compare = useServerFn(findDuplicates);

  const analyze = useMutation({
    mutationFn: async () => {
      const urls = splitUrls(raw);
      if (urls.length === 0) throw new UserError("Collez au moins un lien.");
      if (urls.length > 6) throw new UserError("Six liens au maximum par article.");
      return read({ data: { urls } });
    },
    onSuccess: (found) => {
      const unique = found.filter((s, i) => found.findIndex((x) => x.url === s.url) === i);
      setSources(unique);
      setChosen(unique.filter((s) => s.ok).map((s) => s.url));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const used = sources.filter((s) => s.ok && chosen.includes(s.url));
  const generate = useMutation({
    mutationFn: async () => {
      const list = used.map(({ url, title, author, publishedAt, domain, official, text }) => ({ url, title, author, publishedAt, domain, official, text }));
      const res = await write({ data: { model, sources: list, format, angle, audience } });
      if (!res.ok || !res.data) throw new UserError(res.error ?? "La rédaction n’a pas abouti.");
      const a = res.data;
      const hits: DuplicateHit[] = await compare({ data: { title: a.title, keyword: a.primaryKeyword, urls: list.map((s) => s.url), excludeId: null } }).catch(() => []);
      const value: ArticleDraft = {
        ...EMPTY_ARTICLE, section: "actualite", topicId: topicId || null, authorName: me?.displayName ?? "", title: a.title, slug: a.slug, excerpt: a.excerpt, body: a.body,
        sources: list.map(({ text: _t, ...s }) => s), keyFacts: a.keyFacts, timeline: a.timeline, faq: a.faq, primaryKeyword: a.primaryKeyword, secondaryKeywords: a.secondaryKeywords, metaTitle: a.metaTitle, metaDescription: a.metaDescription,
        aiGenerated: true, aiModel: model,
        notes: { contradictions: a.contradictions, warnings: [...a.warnings, ...hits.map((h) => `L’article « ${h.title} » ${h.reason}.`)], imagePrompt: a.imagePrompt, visualIdeas: a.visualIdeas },
      };
      return value;
    },
    onSuccess: (value) => { setDraft((d) => ({ key: (d?.key ?? 0) + 1, value })); toast.success("Brouillon prêt. Relisez-le, puis enregistrez-le."); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const warnings = sourceWarnings(used);
  const label = generate.isPending ? "Rédaction en cours, jusqu’à deux minutes…" : draft ? "Générer un nouveau brouillon" : "Générer le brouillon";

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <Link to="/admin/articles" className="text-sm font-medium text-primary hover:underline">Tous les articles</Link>
        <div className="mt-3"><PageTitle title="Générer un article depuis des liens" intro="Collez vos sources, vérifiez ce qui a été lu, puis laissez l’IA préparer une synthèse originale. Rien n’est publié sans votre accord." /></div>
      </div>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); analyze.mutate(); }}>
        <Field label="Liens des sources" hint="Un lien par ligne, six au maximum. Les pages réservées aux abonnés ou fermées aux robots ne sont pas lues.">{(id) => <Textarea id={id} rows={4} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={"https://\nhttps://"} />}</Field>
        <Button type="submit" variant={sources.length ? "outline" : "default"} disabled={analyze.isPending || !raw.trim()}>{analyze.isPending && <Loader2 className="animate-spin" />}{analyze.isPending ? "Lecture des pages…" : "Lire les sources"}</Button>
      </form>
      {sources.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold">Sources lues</h2>
          <ul className="space-y-3">
            {sources.map((s, i) => (
              <li key={s.requestedUrl} className="rounded-lg border p-4">
                <div className="flex items-start gap-3">
                  <Checkbox id={`src-${i}`} className="mt-1" disabled={!s.ok} checked={chosen.includes(s.url) && s.ok} onCheckedChange={(on) => setChosen((c) => (on === true ? [...c, s.url] : c.filter((u) => u !== s.url)))} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`src-${i}`} className="break-words font-bold">{s.title}</label>
                    <p className="mt-1 break-words text-sm text-muted-foreground">{[s.domain, s.author || "auteur non indiqué", s.publishedAt ? formatDate(s.publishedAt) : "date non indiquée", s.ok ? `${s.words} mots lus` : ""].filter(Boolean).join(" · ")}</p>
                    <a href={s.ok ? s.url : s.requestedUrl} target="_blank" rel="noreferrer" className="break-all text-sm text-primary hover:underline">{s.ok ? s.url : s.requestedUrl}</a>
                    {!s.ok && <p className="mt-2 text-sm font-semibold text-warning">Non utilisée : {s.problem}</p>}
                    {s.ok && (
                      <>
                        <label className="mt-3 flex items-center gap-2 text-sm"><Checkbox checked={s.official} onCheckedChange={(on) => setSources((l) => l.map((x) => (x.url === s.url ? { ...x, official: on === true } : x)))} /> Source officielle (communiqué, documentation, organisme concerné)</label>
                        <details className="mt-2 text-sm"><summary className="cursor-pointer font-medium">Voir le texte lu</summary><p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-md bg-secondary p-3">{s.text}</p></details>
                      </>
                    )}
                  </div>
                  <Pill tone={s.ok ? "success" : "warning"}>{s.ok ? "Lisible" : "Inutilisable"}</Pill>
                </div>
              </li>
            ))}
          </ul>
          {warnings.length > 0 && <Notice tone="warning"><ul className="list-disc pl-4">{warnings.map((w) => <li key={w}>{w}</li>)}</ul></Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Modèle d’article">{(id) => <Choice id={id} value={format} onChange={(v) => setFormat(v as NewsInput["format"])} options={NEWS_FORMATS} />}</Field>
            <Field label="Thème">{(id) => <Choice id={id} value={topicId} onChange={setTopicId} options={topics.map((t) => ({ value: t.id, label: t.name }))} />}</Field>
            <Field label="Angle (facultatif)">{(id) => <Input id={id} maxLength={300} value={angle} onChange={(e) => setAngle(e.target.value)} placeholder="Ce que cela change pour les indépendants" />}</Field>
            <Field label="Public">{(id) => <Input id={id} maxLength={160} value={audience} onChange={(e) => setAudience(e.target.value)} />}</Field>
            <Field label="Modèle d’IA">{(id) => <Choice id={id} value={model} onChange={(v) => setModel(v as GeminiModel)} options={GEMINI_MODELS} />}</Field>
          </div>
          {draft ? (
            <Confirm title="Remplacer le brouillon affiché ?" text="S’il n’est pas enregistré, il sera perdu." action="Remplacer" onConfirm={() => generate.mutate()} trigger={<Button type="button" variant="outline" disabled={used.length === 0 || generate.isPending}>{generate.isPending && <Loader2 className="animate-spin" />}{label}</Button>} />
          ) : (
            <Button type="button" size="lg" disabled={used.length === 0 || generate.isPending} onClick={() => generate.mutate()}>{generate.isPending && <Loader2 className="animate-spin" />}{label}</Button>
          )}
          <p className="text-xs text-muted-foreground">Le texte des sources est envoyé à Google Gemini pour la rédaction, puis oublié : seuls les liens sont conservés sur le site.</p>
        </section>
      )}
      {draft && (
        <section className="border-t pt-8">
          <h2 className="mb-5 text-xl font-extrabold">Brouillon à relire</h2>
          <ArticleEditor key={draft.key} isNew initial={draft.value} onSaved={(s) => void navigate({ to: "/admin/articles/$id", params: { id: s.id! }, ignoreBlocker: true })} />
        </section>
      )}
    </div>
  );
}
