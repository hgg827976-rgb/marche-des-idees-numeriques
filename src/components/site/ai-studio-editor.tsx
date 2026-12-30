import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Eye, Loader2, Monitor, Plus, Save, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { GuideArticleView } from "@/components/site/guide-content";
import { Choice, Field, Notice, Pill } from "@/components/site/ui";
import type { AiEditAction, GuideDraftData } from "@/lib/ai-studio.types";
import { slugify } from "@/lib/format";

const EDIT_TOOLS: { action: AiEditAction; label: string }[] = [
  { action: "proofread", label: "Corriger l’orthographe" },
  { action: "rephrase", label: "Reformuler" },
  { action: "shorten", label: "Raccourcir" },
  { action: "expand", label: "Développer" },
  { action: "regenerate_faq", label: "Régénérer la FAQ" },
  { action: "improve_seo", label: "Améliorer le SEO" },
];

const AUTOSAVE_KEY = "dm_studio_ia_draft_backup_v1";

export function AiStudioEditor({
  draft,
  onChange,
  onSave,
  onTogglePublish,
  onAiAction,
  saving,
  aiBusyAction,
  aiError,
  savedNotice,
  linkOptions,
  dirty,
  locked,
}: {
  draft: GuideDraftData;
  onChange: (next: GuideDraftData) => void;
  onSave: (publishState?: boolean) => void;
  onTogglePublish: (nextPublish: boolean) => void;
  onAiAction: (action: AiEditAction) => void;
  saving: boolean;
  aiBusyAction: AiEditAction | null;
  aiError: string | null;
  savedNotice: string | null;
  linkOptions: { label: string; path: string }[];
  /** Modifications non enregistrées : seules celles-ci sont copiées sur l’appareil. */
  dirty: boolean;
  /** Une génération ou un enregistrement est en cours : la saisie serait écrasée. */
  locked: boolean;
}) {
  const [view, setView] = useState<"edit" | "desktop" | "mobile">("edit");
  const [selectedLink, setSelectedLink] = useState(linkOptions[0]?.path ?? "/catalogue");

  useEffect(() => {
    if (!dirty) return;
    try {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(draft));
    } catch {
      // Ignorer si le stockage local est indisponible.
    }
  }, [draft, dirty]);

  const patch = (p: Partial<GuideDraftData>) => onChange({ ...draft, ...p });
  const appendHeading = (prefix: "## " | "### ") =>
    patch({ body: `${draft.body.trimEnd()}\n\n${prefix}Nouveau titre\n` });

  const addInternalLink = () => {
    const found = linkOptions.find((l) => l.path === selectedLink);
    if (!found) return;
    if (draft.internalLinks.some((l) => l.path === found.path)) return;
    patch({ internalLinks: [...draft.internalLinks, found] });
  };

  return (
    <section className="space-y-5 rounded-lg border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-foreground">Éditeur d’article</h2>
          <Pill tone={draft.isPublished ? "success" : "neutral"}>
            {draft.isPublished ? "Article publié" : draft.id ? "Brouillon enregistré" : "Nouveau brouillon"}
          </Pill>
          {dirty && !savedNotice && <Pill tone="warning">Modifications non enregistrées</Pill>}
          {savedNotice && <Pill tone="info">{savedNotice}</Pill>}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode d’affichage">
          <Button type="button" size="sm" variant={view === "edit" ? "default" : "outline"} onClick={() => setView("edit")}>
            <Eye className="mr-1.5 size-3.5" /> Éditeur
          </Button>
          <Button type="button" size="sm" variant={view === "desktop" ? "default" : "outline"} onClick={() => setView("desktop")}>
            <Monitor className="mr-1.5 size-3.5" /> Aperçu PC
          </Button>
          <Button type="button" size="sm" variant={view === "mobile" ? "default" : "outline"} onClick={() => setView("mobile")}>
            <Smartphone className="mr-1.5 size-3.5" /> Aperçu mobile
          </Button>
        </div>
      </div>

      {aiError && <Notice tone="warning">{aiError}</Notice>}

      {view !== "edit" ? (
        <div className={view === "mobile" ? "mx-auto max-w-[375px] rounded-2xl border-2 border-foreground/15 bg-background p-4 shadow-sm" : "rounded-lg border bg-background p-6"}>
          <GuideArticleView
            title={draft.title}
            excerpt={draft.excerpt}
            body={draft.body}
            publishedAt={draft.publishedAt}
            coverImageUrl={draft.coverImageUrl}
            coverImageAlt={draft.coverImageAlt}
            faq={draft.faq}
            internalLinks={draft.internalLinks}
            preview
          />
        </div>
      ) : (
        <fieldset disabled={locked} aria-label="Champs de l’article" className="min-w-0 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Titre principal (H1)">
                {(id) => <Input id={id} required maxLength={140} value={draft.title} onChange={(e) => patch({ title: e.target.value })} />}
              </Field>
            </div>
            <Field label="Slug SEO" hint="URL publique : /guides/votre-slug">
              {(id) => (
                <Input
                  id={id}
                  maxLength={120}
                  value={draft.slug}
                  onChange={(e) => patch({ slug: e.target.value })}
                  onBlur={() => patch({ slug: slugify(draft.slug || draft.title) })}
                />
              )}
            </Field>
            <Field label="Mot-clé principal">
              {(id) => <Input id={id} maxLength={100} value={draft.primaryKeyword} onChange={(e) => patch({ primaryKeyword: e.target.value })} />}
            </Field>
            <Field label={`Meta title (${draft.metaTitle.length}/75)`} hint="Idéal : 50 à 65 caractères.">
              {(id) => <Input id={id} maxLength={75} value={draft.metaTitle} onChange={(e) => patch({ metaTitle: e.target.value })} />}
            </Field>
            <Field label={`Mots-clés secondaires (${draft.secondaryKeywords.length}/5)`} hint="Séparés par des virgules.">
              {(id) => (
                <KeywordsInput id={id} value={draft.secondaryKeywords} onChange={(secondaryKeywords) => patch({ secondaryKeywords })} />
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field label={`Meta description (${draft.metaDescription.length}/170)`} hint="Idéal : 130 à 160 caractères.">
                {(id) => <Textarea id={id} rows={2} maxLength={170} value={draft.metaDescription} onChange={(e) => patch({ metaDescription: e.target.value })} />}
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Introduction / résumé affiché sur /guides">
                {(id) => <Textarea id={id} rows={2} maxLength={300} value={draft.excerpt} onChange={(e) => patch({ excerpt: e.target.value })} />}
              </Field>
            </div>
            <Field label="Image de couverture (URL https://)" hint="Facultatif : uniquement une URL https:// publique.">
              {(id) => <Input id={id} type="url" placeholder="https://..." value={draft.coverImageUrl} onChange={(e) => patch({ coverImageUrl: e.target.value })} />}
            </Field>
            <Field label="Texte alternatif SEO de l’image">
              {(id) => <Input id={id} maxLength={200} value={draft.coverImageAlt} onChange={(e) => patch({ coverImageAlt: e.target.value })} />}
            </Field>
          </div>

          <div className="space-y-2 rounded-md border bg-secondary/40 p-3">
            <p className="text-xs font-semibold text-foreground">Actions IA sur l’article (votre texte est conservé si l’appel échoue)</p>
            <div className="flex flex-wrap gap-2">
              {EDIT_TOOLS.map((t) => (
                <Button key={t.action} type="button" size="sm" variant="outline" disabled={locked || draft.body.trim().length < 10} onClick={() => onAiAction(t.action)}>
                  {aiBusyAction === t.action ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Sparkles className="mr-1.5 size-3.5 text-primary" />}
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">Contenu (utilisez ## pour H2 et ### pour H3)</span>
              <div className="flex gap-1.5">
                <Button type="button" size="sm" variant="outline" onClick={() => appendHeading("## ")}>+ H2</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => appendHeading("### ")}>+ H3</Button>
              </div>
            </div>
            <Textarea aria-label="Contenu de l’article" rows={16} maxLength={30000} value={draft.body} onChange={(e) => patch({ body: e.target.value })} className="font-mono text-sm" />
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">FAQ structurée ({draft.faq.length})</h3>
              <Button type="button" size="sm" variant="outline" onClick={() => patch({ faq: [...draft.faq, { question: "", answer: "" }] })}>
                <Plus className="mr-1 size-3.5" /> Ajouter une question
              </Button>
            </div>
            {draft.faq.map((item, idx) => (
              <div key={idx} className="space-y-2 rounded-md border p-3">
                <div className="flex gap-2">
                  <Input
                    aria-label={`Question ${idx + 1}`}
                    maxLength={240}
                    placeholder={`Question ${idx + 1}`}
                    value={item.question}
                    onChange={(e) => {
                      const next = draft.faq.map((f, i) => (i === idx ? { ...f, question: e.target.value } : f));
                      patch({ faq: next });
                    }}
                  />
                  <Button type="button" size="icon" variant="outline" aria-label="Supprimer cette question" onClick={() => patch({ faq: draft.faq.filter((_, i) => i !== idx) })}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <Textarea
                  rows={2}
                  aria-label={`Réponse ${idx + 1}`}
                  maxLength={1200}
                  placeholder="Réponse claire et utile"
                  value={item.answer}
                  onChange={(e) => {
                    const next = draft.faq.map((f, i) => (i === idx ? { ...f, answer: e.target.value } : f));
                    patch({ faq: next });
                  }}
                />
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t pt-4">
            <h3 className="text-sm font-bold">Liens internes DigitalMarket ({draft.internalLinks.length})</h3>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <Choice
                  value={selectedLink}
                  onChange={setSelectedLink}
                  label="Choisir une page interne"
                  options={linkOptions.map((l) => ({ value: l.path, label: `${l.label} (${l.path})` }))}
                />
              </div>
              <Button type="button" variant="outline" onClick={addInternalLink}>
                <Plus className="mr-1 size-3.5" /> Ajouter ce lien
              </Button>
            </div>
            {draft.internalLinks.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {draft.internalLinks.map((l, i) => (
                  <li key={i} className="inline-flex items-center gap-1.5 rounded-md border bg-secondary px-2.5 py-1 text-xs">
                    <span>{l.label} ({l.path})</span>
                    <button type="button" aria-label={`Retirer ${l.label}`} onClick={() => patch({ internalLinks: draft.internalLinks.filter((_, idx) => idx !== i) })} className="text-muted-foreground hover:text-destructive">×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={locked || !draft.title.trim() || !draft.body.trim()} onClick={() => onSave()}>
            {saving ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Save className="mr-1.5 size-4" />}
            {draft.isPublished ? "Enregistrer les modifications" : "Enregistrer en brouillon"}
          </Button>
          {draft.isPublished ? (
            <Confirm
              title="Dépublier cet article ?"
              text="L’article ne sera plus visible sur /guides mais restera conservé en brouillon."
              action="Dépublier"
              onConfirm={() => onTogglePublish(false)}
              trigger={<Button type="button" variant="outline" disabled={locked}>Dépublier</Button>}
            />
          ) : (
            <Confirm
              title="Publier cet article sur /guides ?"
              text="Vous confirmez avoir relu l’article. Il deviendra visible publiquement sur DigitalMarket et dans le sitemap."
              action="Publier maintenant"
              onConfirm={() => onTogglePublish(true)}
              trigger={<Button type="button" variant="outline" disabled={locked || !draft.title.trim() || !draft.body.trim()}>Publier manuellement</Button>}
            />
          )}
        </div>
        {draft.isPublished && draft.slug && (
          <Link to="/guides/$slug" params={{ slug: draft.slug }} className="text-sm font-medium text-primary hover:underline">
            Voir l’article public →
          </Link>
        )}
      </div>
    </section>
  );
}

const parseKeywords = (raw: string) => raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);

/** Garde le texte brut pendant la frappe, sinon la virgule disparaît dès qu'on la tape. */
function KeywordsInput({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [raw, setRaw] = useState(value.join(", "));
  const shown = parseKeywords(raw).join() === value.join() ? raw : value.join(", ");
  return (
    <Input
      id={id}
      maxLength={420}
      value={shown}
      onChange={(e) => {
        setRaw(e.target.value);
        onChange(parseKeywords(e.target.value));
      }}
    />
  );
}

export function clearSavedDraftBackup() {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignorer si le stockage local est indisponible.
  }
}

export function readSavedDraftBackup(): GuideDraftData | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuideDraftData;
    return parsed && typeof parsed.title === "string" ? parsed : null;
  } catch {
    return null;
  }
}
