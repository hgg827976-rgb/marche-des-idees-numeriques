import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { AiStudioEditor, clearSavedDraftBackup, readSavedDraftBackup } from "@/components/site/ai-studio-editor";
import { Confirm } from "@/components/site/confirm";
import { AiStudioForm, type StudioRunState } from "@/components/site/ai-studio-form";
import { isSafeImageUrl } from "@/components/site/guide-content";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, Empty, Notice, PageTitle, Pill, QueryView, Stat } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { generateAiArticle, getAiStudioStatus, runAiEditAction } from "@/lib/ai-studio.functions";
import {
  GEMINI_MODELS,
  type AiEditAction,
  DEFAULT_GEMINI_MODEL,
  type GeminiModel,
  type GenerateArticleInput,
  type GuideDraftData,
  generateArticleInputSchema,
  isInternalPath,
  parseFaqJson,
  parseLinksJson,
} from "@/lib/ai-studio.types";
import { errorMessage, formatDate, formatDateTime, slugify, UserError } from "@/lib/format";

type TabId = "generate" | "ai" | "drafts" | "published" | "history" | "settings";

const TABS: { id: TabId; label: string }[] = [
  { id: "generate", label: "Générer un article" },
  { id: "ai", label: "Mes articles générés" },
  { id: "drafts", label: "Brouillons" },
  { id: "published", label: "Articles publiés" },
  { id: "history", label: "Historique des générations" },
  { id: "settings", label: "Paramètres du fournisseur IA" },
];

const EMPTY_DRAFT: GuideDraftData = {
  title: "",
  slug: "",
  excerpt: "",
  body: "",
  metaTitle: "",
  metaDescription: "",
  primaryKeyword: "",
  secondaryKeywords: [],
  coverImageUrl: "",
  coverImageAlt: "",
  faq: [],
  internalLinks: [],
  isPublished: false,
  publishedAt: null,
  aiGenerated: false,
  aiProvider: null,
  aiModel: null,
};

function rowToDraft(g: Tables<"guides">): GuideDraftData {
  return {
    id: g.id,
    title: g.title,
    slug: g.slug,
    excerpt: g.excerpt,
    body: g.body,
    metaTitle: g.meta_title,
    metaDescription: g.meta_description,
    primaryKeyword: g.primary_keyword,
    secondaryKeywords: g.secondary_keywords ?? [],
    coverImageUrl: g.cover_image_url,
    coverImageAlt: g.cover_image_alt,
    faq: parseFaqJson(g.faq),
    internalLinks: parseLinksJson(g.internal_links),
    isPublished: g.is_published,
    publishedAt: g.published_at,
    aiGenerated: g.ai_generated,
    aiProvider: g.ai_provider,
    aiModel: g.ai_model,
  };
}

export const Route = createFileRoute("/_authenticated/admin/studio-ia")({
  head: () => ({ meta: [{ title: "Studio IA | Administration | DigitalMarket" }, { name: "robots", content: "noindex" }] }),
  component: StudioIaPage,
});

function StudioIaPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabId>("generate");
  const [model, setModel] = useState<GeminiModel>(DEFAULT_GEMINI_MODEL);
  const [draft, setDraft] = useState<GuideDraftData | null>(null);
  const [runState, setRunState] = useState<StudioRunState>("idle");
  const [genError, setGenError] = useState<string | null>(null);
  const [aiEditError, setAiEditError] = useState<string | null>(null);
  const [aiBusyAction, setAiBusyAction] = useState<AiEditAction | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [formSeed, setFormSeed] = useState<{ key: number; input: GenerateArticleInput | null }>({ key: 0, input: null });

  /** Demande confirmation avant de remplacer un article aux modifications non enregistrées. */
  const guard = (run: () => void) => (dirty ? setPending(() => run) : run());

  const fetchStatus = useServerFn(getAiStudioStatus);
  const callGenerate = useServerFn(generateAiArticle);
  const callEdit = useServerFn(runAiEditAction);

  useEffect(() => {
    setHasBackup(Boolean(readSavedDraftBackup()?.title));
  }, []);

  const statusQuery = useQuery({
    queryKey: ["admin", "ai-studio", "status"],
    queryFn: () => fetchStatus(),
  });
  const catalogQuery = useQuery({
    queryKey: ["admin", "ai-studio", "catalog"],
    queryFn: async () => {
      const [cats, prods] = await Promise.all([
        supabase.from("categories").select("slug, name").order("sort_order").limit(30),
        supabase.from("products").select("slug, title").eq("status", "approved").order("title").limit(50),
      ]);
      if (cats.error) throw cats.error;
      if (prods.error) throw prods.error;
      return { categories: cats.data ?? [], products: prods.data ?? [] };
    },
  });

  const keyConfigured = statusQuery.data?.providers.find((p) => p.id === "gemini")?.configured ?? true;
  const categories = catalogQuery.data?.categories ?? [];
  const products = catalogQuery.data?.products ?? [];
  const linkOptions = [
    { label: "Catalogue DigitalMarket", path: "/catalogue" },
    { label: "Toutes les catégories", path: "/categories" },
    { label: "Tous les guides", path: "/guides" },
    { label: "Contact", path: "/contact" },
    ...categories.map((c) => ({ label: `Catégorie : ${c.name}`, path: `/categories/${c.slug}` })),
    ...products.map((p) => ({ label: `Produit : ${p.title}`, path: `/produit/${p.slug}` })),
  ];

  const generateMut = useMutation({
    mutationFn: (input: GenerateArticleInput) => callGenerate({ data: input }),
    onMutate: () => {
      setRunState("generating");
      setGenError(null);
      setSavedNotice(null);
    },
    onSuccess: (res, input) => {
      void qc.invalidateQueries({ queryKey: ["admin", "ai-studio"] });
      if (!res.ok || !res.data) {
        setRunState(res.status === "quota_exceeded" || res.status === "missing_key" || res.status === "invalid_key" ? res.status : "error");
        setGenError(res.error ?? "La génération n’a pas abouti.");
        return;
      }
      const g = res.data;
      setRunState("done");
      setSavedNotice(res.notice ?? null);
      setDirty(true);
      setDraft({
        title: g.title,
        slug: slugify(g.slug || g.title),
        excerpt: g.excerpt,
        body: g.body,
        metaTitle: g.metaTitle,
        metaDescription: g.metaDescription,
        primaryKeyword: g.primaryKeyword,
        secondaryKeywords: g.secondaryKeywords,
        coverImageUrl: "",
        coverImageAlt: g.coverImageAlt,
        faq: g.faq,
        internalLinks: g.internalLinks,
        isPublished: false,
        publishedAt: null,
        aiGenerated: true,
        aiProvider: "gemini",
        aiModel: input.model,
      });
      toast.success("Article généré. Relisez-le et enregistrez-le en brouillon.");
    },
    onError: (e) => {
      setRunState("error");
      setGenError(errorMessage(e));
    },
  });

  const saveMut = useMutation({
    mutationFn: async ({ nextDraft, forcePublish }: { nextDraft: GuideDraftData; forcePublish?: boolean }) => {
      const cover = nextDraft.coverImageUrl.trim();
      if (cover && !isSafeImageUrl(cover)) throw new UserError("L’image de couverture doit être une adresse https:// valide.");
      const isPublished = forcePublish ?? nextDraft.isPublished;
      const payload = {
        title: nextDraft.title.trim(),
        slug: slugify(nextDraft.slug || nextDraft.title),
        excerpt: nextDraft.excerpt.trim(),
        body: nextDraft.body.trim(),
        meta_title: nextDraft.metaTitle.trim(),
        meta_description: nextDraft.metaDescription.trim(),
        primary_keyword: nextDraft.primaryKeyword.trim(),
        secondary_keywords: nextDraft.secondaryKeywords.slice(0, 5),
        cover_image_url: cover,
        cover_image_alt: nextDraft.coverImageAlt.trim(),
        faq: nextDraft.faq.filter((f) => f.question.trim() && f.answer.trim()) as unknown as Json[],
        internal_links: nextDraft.internalLinks.filter((l) => isInternalPath(l.path)) as unknown as Json[],
        is_published: isPublished,
        published_at: isPublished ? (nextDraft.publishedAt ?? new Date().toISOString()) : nextDraft.publishedAt,
        ai_generated: nextDraft.aiGenerated,
        ai_provider: nextDraft.aiProvider,
        ai_model: nextDraft.aiModel,
      };
      const res = nextDraft.id
        ? await supabase.from("guides").update(payload).eq("id", nextDraft.id).select("*").single()
        : await supabase.from("guides").insert(payload).select("*").single();
      if (res.error?.code === "23505") throw new UserError("Cette adresse (slug) est déjà utilisée par un autre article. Modifiez-la puis réessayez.");
      if (res.error) throw res.error;
      return rowToDraft(res.data);
    },
    onSuccess: async (saved, vars) => {
      setDraft(saved);
      setDirty(false);
      setHasBackup(false);
      clearSavedDraftBackup();
      const msg =
        vars.forcePublish === true
          ? "Article publié sur /guides"
          : vars.forcePublish === false
            ? "Article dépublié (remis en brouillon)"
            : saved.isPublished
              ? "Modifications enregistrées"
              : "Brouillon enregistré";
      setSavedNotice(msg);
      toast.success(msg);
      await qc.invalidateQueries({ queryKey: ["admin", "guides"] });
      await qc.invalidateQueries({ queryKey: ["admin", "ai-studio"] });
      await qc.invalidateQueries({ queryKey: ["public", "guides"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  async function handleAiAction(action: AiEditAction) {
    if (!draft || aiBusyAction) return;
    setAiBusyAction(action);
    setAiEditError(null);
    try {
      const res = await callEdit({
        data: {
          provider: "gemini",
          model,
          action,
          title: draft.title,
          primaryKeyword: draft.primaryKeyword,
          secondaryKeywords: draft.secondaryKeywords,
          text: draft.body,
          ...(draft.id ? { guideId: draft.id } : {}),
        },
      });
      void qc.invalidateQueries({ queryKey: ["admin", "ai-studio"] });
      if (!res.ok || !res.data) {
        setAiEditError(res.error ?? "L’action IA a échoué. Votre contenu a été conservé.");
        return;
      }
      const d = res.data;
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              ...(d.text ? { body: d.text } : {}),
              ...(d.metaTitle ? { metaTitle: d.metaTitle } : {}),
              ...(d.metaDescription ? { metaDescription: d.metaDescription } : {}),
              ...(d.excerpt ? { excerpt: d.excerpt } : {}),
              ...(d.faq ? { faq: d.faq } : {}),
            }
          : prev,
      );
      setDirty(true);
      setSavedNotice("Modification IA appliquée");
      toast.success("Action IA appliquée. Pensez à enregistrer.");
    } catch (e) {
      setAiEditError(errorMessage(e));
    } finally {
      setAiBusyAction(null);
    }
  }

  function openGuideInEditor(g: Tables<"guides">) {
    guard(() => {
      setDraft(rowToDraft(g));
      setDirty(false);
      setSavedNotice(null);
      setAiEditError(null);
      setTab("generate");
    });
  }

  async function retry(h: HistoryRow) {
    if (h.guide_id) {
      const { data, error } = await supabase.from("guides").select("*").eq("id", h.guide_id).maybeSingle();
      if (error || !data) toast.error("Cet article n’est plus disponible.");
      else openGuideInEditor(data);
      return;
    }
    const saved = generateArticleInputSchema.omit({ model: true }).safeParse(h.input);
    const blank = generateArticleInputSchema.safeParse({ topic: h.topic, primaryKeyword: h.topic.slice(0, 100), audience: "Indépendants et petites entreprises" });
    const input = saved.success ? { ...saved.data, model } : blank.success ? { ...blank.data, primaryKeyword: "" } : null;
    setFormSeed((s) => ({ key: s.key + 1, input }));
    setRunState("idle");
    setGenError(null);
    setTab("generate");
    toast.info("Réglages repris : vérifiez-les puis lancez la génération.");
  }

  const locked = generateMut.isPending || saveMut.isPending || aiBusyAction !== null;

  return (
    <div className="space-y-6">
      <PageTitle
        title="Studio IA"
        intro="Générez, modifiez, prévisualisez et publiez manuellement des articles SEO dans le CMS Guides existant."
        action={
          <Button type="button" variant="outline" disabled={locked} onClick={() => guard(() => { setDraft(EMPTY_DRAFT); setDirty(false); setSavedNotice(null); setTab("generate"); })}>
            Nouvel article vierge
          </Button>
        }
      />

      <div className="flex gap-1.5 overflow-x-auto border-b pb-2" role="tablist" aria-label="Sections du Studio IA">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Reste monté : changer d’onglet ne vide pas le formulaire. */}
        <div className="space-y-6" hidden={tab !== "generate"}>
          {hasBackup && !draft && (
            <Notice tone="info">
              Un brouillon local non enregistré a été retrouvé.{" "}
              <button
                type="button"
                className="font-semibold text-primary underline"
                onClick={() => {
                  const b = readSavedDraftBackup();
                  if (b) {
                    setDraft({ ...EMPTY_DRAFT, ...b });
                    setDirty(true);
                  }
                }}
              >
                Restaurer dans l’éditeur
              </button>
            </Notice>
          )}
          <AiStudioForm
            key={formSeed.key}
            initial={formSeed.input}
            model={model}
            keyConfigured={keyConfigured}
            categories={categories}
            products={products}
            runState={runState}
            errorText={genError}
            onSubmit={(input) => { if (!locked) guard(() => generateMut.mutate(input)); }}
          />
          {draft && (
            <AiStudioEditor
              draft={draft}
              onChange={(next) => { setDraft(next); setDirty(true); setSavedNotice(null); }}
              onSave={() => saveMut.mutate({ nextDraft: draft })}
              onTogglePublish={(pub) => saveMut.mutate({ nextDraft: draft, forcePublish: pub })}
              onAiAction={(a) => void handleAiAction(a)}
              saving={saveMut.isPending}
              aiBusyAction={aiBusyAction}
              aiError={aiEditError}
              savedNotice={savedNotice}
              linkOptions={linkOptions}
              dirty={dirty}
              locked={locked}
            />
          )}
        </div>

      {tab === "ai" && <GuidesTab filter="ai" onOpen={openGuideInEditor} />}
      {tab === "drafts" && <GuidesTab filter="drafts" onOpen={openGuideInEditor} />}
      {tab === "published" && (
        <GuidesTab
          filter="published"
          onOpen={openGuideInEditor}
          onUnpublished={(id) => setDraft((d) => (d?.id === id ? { ...d, isPublished: false } : d))}
        />
      )}
      {tab === "history" && <HistoryTab onRetry={(h) => void retry(h)} />}
      {tab === "settings" && (
        <QueryView query={statusQuery}>
          {(s) => {
            const gemini = s.providers[0];
            return (
              <div className="space-y-6">
                <div className="grid gap-6 sm:grid-cols-3">
                  <Stat label="Générations enregistrées" value={s.totalGenerations} />
                  <Stat label="Erreurs / quotas" value={s.errorCount} />
                  <Stat label="Dernière génération" value={s.lastGeneration ? formatDateTime(s.lastGeneration.created_at) : "Aucune"} />
                </div>
                <div className="space-y-4 rounded-lg border bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold">{gemini?.name ?? "Google Gemini API"}</h2>
                      <p className="text-sm text-muted-foreground">Fournisseur prioritaire — architecture extensible à d’autres fournisseurs gratuits.</p>
                    </div>
                    <Pill tone={gemini?.configured ? "success" : "warning"}>
                      {gemini?.configured ? "Clé GEMINI_API_KEY enregistrée" : "Clé GEMINI_API_KEY absente"}
                    </Pill>
                  </div>
                  <div className="max-w-sm">
                    <Choice label="Modèle Gemini" value={model} onChange={(v) => setModel(v as GeminiModel)} options={GEMINI_MODELS} />
                  </div>
                  <Notice tone="info">
                    <p>{gemini?.freeTierNote}</p>
                    <p className="mt-1">Les quotas exacts ne sont pas renvoyés par l’API : aucune consommation estimée n’est affichée comme donnée réelle. En cas d’erreur 429, aucun basculement vers une offre payante n’est effectué.</p>
                    <p className="mt-1">Au niveau gratuit, Google peut utiliser les textes envoyés pour améliorer ses produits : n’y mettez aucune donnée personnelle ou confidentielle.</p>
                  </Notice>
                  {!gemini?.configured && (
                    <div className="rounded-md bg-secondary p-4 text-sm">
                      <p className="font-bold">Comment activer Google Gemini gratuitement :</p>
                      <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                        <li>Créez une clé sur Google AI Studio (sans activer de facturation).</li>
                        <li>Ajoutez le secret serveur <code>GEMINI_API_KEY</code> dans les paramètres Secrets du projet.</li>
                        <li>Revenez dans Studio IA et lancez votre première génération.</li>
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            );
          }}
        </QueryView>
      )}

      <AlertDialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remplacer l’article en cours ?</AlertDialogTitle>
            <AlertDialogDescription>
              L’éditeur contient des modifications non enregistrées. Enregistrez-les d’abord si vous voulez les garder.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => pending?.()}>Remplacer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function GuidesTab({
  filter,
  onOpen,
  onUnpublished,
}: {
  filter: "ai" | "drafts" | "published";
  onOpen: (g: Tables<"guides">) => void;
  onUnpublished?: (id: string) => void;
}) {
  const unpublish = useAction(async (id: string) => {
    const res = await supabase.from("guides").update({ is_published: false }).eq("id", id);
    if (!res.error) onUnpublished?.(id);
    return res;
  }, "Article dépublié (remis en brouillon)");
  const list = usePaged(["admin", "ai-studio", "guides", filter], (a, b) => {
    let q = supabase.from("guides").select("*", { count: "exact" });
    if (filter === "ai") q = q.eq("ai_generated", true);
    if (filter === "drafts") q = q.eq("is_published", false);
    if (filter === "published") q = q.eq("is_published", true);
    return q.order("updated_at", { ascending: false }).order("id").range(a, b);
  });
  const emptyText =
    filter === "ai"
      ? "Aucun article généré par IA pour le moment."
      : filter === "drafts"
        ? "Aucun brouillon."
        : "Aucun article publié.";
  return (
    <PagedList list={list} empty={emptyText}>
      {(g) => (
        <Row
          main={
            <button type="button" onClick={() => onOpen(g)} className="text-left font-semibold hover:text-primary">
              {g.title}
            </button>
          }
          sub={`Modifié le ${formatDate(g.updated_at)} · /guides/${g.slug}${g.ai_model ? ` · ${g.ai_model}` : ""}`}
          aside={
            <div className="flex flex-wrap items-center gap-2">
              {g.ai_generated && <Pill tone="info">IA</Pill>}
              <Pill tone={g.is_published ? "success" : "neutral"}>{g.is_published ? "Publié" : "Brouillon"}</Pill>
              <Button type="button" size="sm" variant="outline" onClick={() => onOpen(g)}>Ouvrir</Button>
              {g.is_published && (
                <Button asChild size="sm" variant="ghost">
                  <Link to="/guides/$slug" params={{ slug: g.slug }}>Voir</Link>
                </Button>
              )}
              {filter === "published" && (
                <Confirm
                  title="Dépublier cet article ?"
                  text="L’article ne sera plus visible sur /guides mais restera conservé en brouillon."
                  action="Dépublier"
                  onConfirm={() => unpublish.mutate(g.id)}
                  trigger={<Button type="button" size="sm" variant="outline" disabled={unpublish.isPending}>Dépublier</Button>}
                />
              )}
            </div>
          }
        />
      )}
    </PagedList>
  );
}

type HistoryRow = Pick<
  Tables<"ai_generations">,
  "id" | "provider" | "model" | "action" | "topic" | "status" | "http_status" | "error_message" | "created_at" | "guide_id" | "input"
>;

const ACTION_LABELS: Record<string, string> = {
  generate: "Génération d’article",
  proofread: "Correction",
  rephrase: "Reformulation",
  shorten: "Raccourcissement",
  expand: "Développement",
  regenerate_faq: "Nouvelle FAQ",
  improve_seo: "Amélioration SEO",
};

function HistoryTab({ onRetry }: { onRetry: (h: HistoryRow) => void }) {
  const list = usePaged(["admin", "ai-studio", "history"], (a, b) =>
    supabase
      .from("ai_generations")
      .select("id, provider, model, action, topic, status, http_status, error_message, created_at, guide_id, input", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(a, b),
  );
  const toneOf = (s: string) =>
    s === "completed" ? "success" : s === "quota_exceeded" ? "warning" : s === "running" ? "info" : "danger";
  const labelOf = (s: string) =>
    s === "completed" ? "Terminée" : s === "quota_exceeded" ? "Quota épuisé" : s === "running" ? "En cours" : "Erreur";
  return (
    <PagedList list={list} empty="Aucune génération enregistrée pour le moment.">
      {(h) => (
        <Row
          main={<span>{h.topic || h.action}</span>}
          sub={`${formatDateTime(h.created_at)} · Google Gemini (${h.model}) · ${ACTION_LABELS[h.action] ?? h.action}${h.http_status ? ` · HTTP ${h.http_status}` : ""}${h.error_message ? ` — ${h.error_message}` : ""}`}
          aside={
            <>
              <Pill tone={toneOf(h.status)}>{labelOf(h.status)}</Pill>
              {h.guide_id ? (
                <Button type="button" size="sm" variant="outline" onClick={() => onRetry(h)}>Ouvrir l’article</Button>
              ) : (
                h.action === "generate" && h.status !== "running" && (
                  <Button type="button" size="sm" variant="outline" onClick={() => onRetry(h)}>Réessayer</Button>
                )
              )}
            </>
          }
        />
      )}
    </PagedList>
  );
}
