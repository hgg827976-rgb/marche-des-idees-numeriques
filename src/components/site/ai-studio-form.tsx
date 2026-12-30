import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Choice, Field, Notice, Pill } from "@/components/site/ui";
import {
  AI_LENGTHS,
  AI_OBJECTIVES,
  AI_TONES,
  type GeminiModel,
  type GenerateArticleInput,
} from "@/lib/ai-studio.types";

export type StudioRunState = "idle" | "generating" | "done" | "error" | "quota_exceeded" | "missing_key" | "invalid_key";

const STATE_META: Record<StudioRunState, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  idle: { label: "En attente", tone: "neutral" },
  generating: { label: "Génération en cours", tone: "info" },
  done: { label: "Génération terminée", tone: "success" },
  error: { label: "Erreur", tone: "danger" },
  quota_exceeded: { label: "Quota épuisé", tone: "warning" },
  missing_key: { label: "Clé API absente", tone: "warning" },
  invalid_key: { label: "Clé API invalide", tone: "danger" },
};

export function AiStudioForm({
  model,
  keyConfigured,
  categories,
  products,
  runState,
  errorText,
  initial,
  onSubmit,
}: {
  model: GeminiModel;
  keyConfigured: boolean;
  categories: { slug: string; name: string }[];
  products: { slug: string; title: string }[];
  runState: StudioRunState;
  errorText: string | null;
  initial: GenerateArticleInput | null;
  onSubmit: (input: GenerateArticleInput) => void;
}) {
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [primaryKeyword, setPrimaryKeyword] = useState(initial?.primaryKeyword ?? "");
  const [secondaryRaw, setSecondaryRaw] = useState(initial?.secondaryKeywords.join(", ") ?? "");
  const [categoryName, setCategoryName] = useState(initial?.categoryName || "__none__");
  const [audience, setAudience] = useState(initial?.audience ?? "Indépendants et petites entreprises (Belgique, France, Luxembourg, Suisse)");
  const [length, setLength] = useState<GenerateArticleInput["length"]>(initial?.length ?? "medium");
  const [tone, setTone] = useState<GenerateArticleInput["tone"]>(initial?.tone ?? "pedagogique");
  const [objective, setObjective] = useState<GenerateArticleInput["objective"]>(initial?.objective ?? "informer");
  const [productSlug, setProductSlug] = useState(initial?.featuredProductSlug || "__none__");

  const secondaryKeywords = secondaryRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const badge = STATE_META[runState];
  const busy = runState === "generating";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const chosenProduct = products.find((p) => p.slug === productSlug);
    onSubmit({
      provider: "gemini",
      model,
      topic: topic.trim(),
      primaryKeyword: primaryKeyword.trim(),
      secondaryKeywords,
      categoryName: categoryName === "__none__" ? "" : categoryName,
      audience: audience.trim(),
      length,
      tone,
      objective,
      featuredProductSlug: chosenProduct?.slug ?? "",
      featuredProductTitle: chosenProduct?.title ?? "",
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Paramètres de l’article</h2>
          <p className="text-xs text-muted-foreground">Modèle actif : {model} · Google Gemini</p>
        </div>
        <Pill tone={badge.tone}>{badge.label}</Pill>
      </div>

      {!keyConfigured && (
        <Notice tone="warning">
          <strong>Clé serveur <code>GEMINI_API_KEY</code> non configurée.</strong> Ajoutez votre clé Google AI Studio dans les secrets du projet (voir l’onglet <em>Paramètres IA</em>) pour activer la génération. L’éditeur et les brouillons Guides restent entièrement utilisables.
        </Notice>
      )}

      {errorText && (
        <Notice tone="warning">
          <strong>{runState === "quota_exceeded" ? "Quota gratuit atteint" : "Génération interrompue"} :</strong> {errorText}
        </Notice>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Sujet de l’article" hint="Ex. : Comment organiser ses prompts IA pour gagner du temps en freelance">
            {(id) => <Input id={id} required minLength={4} maxLength={240} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Sujet précis à traiter…" />}
          </Field>
        </div>

        <Field label="Mot-clé principal" hint="Ciblé naturellement dans le H1, les H2 et les balises SEO.">
          {(id) => <Input id={id} required minLength={2} maxLength={100} value={primaryKeyword} onChange={(e) => setPrimaryKeyword(e.target.value)} placeholder="ex. prompts IA freelance" />}
        </Field>

        <Field label={`Mots-clés secondaires (${secondaryKeywords.length}/5)`} hint="Séparés par des virgules (5 maximum).">
          {(id) => <Input id={id} maxLength={420} value={secondaryRaw} onChange={(e) => setSecondaryRaw(e.target.value)} placeholder="productivité, modèles, gain de temps" />}
        </Field>

        <Field label="Catégorie">
          {(id) => (
            <Choice
              id={id}
              value={categoryName}
              onChange={setCategoryName}
              options={[{ value: "__none__", label: "Toutes catégories" }, ...categories.map((c) => ({ value: c.name, label: c.name }))]}
            />
          )}
        </Field>

        <Field label="Public cible">
          {(id) => <Input id={id} required minLength={2} maxLength={160} value={audience} onChange={(e) => setAudience(e.target.value)} />}
        </Field>

        <Field label="Longueur souhaitée">
          {(id) => <Choice id={id} value={length} onChange={(v) => setLength(v as GenerateArticleInput["length"])} options={AI_LENGTHS} />}
        </Field>

        <Field label="Ton">
          {(id) => <Choice id={id} value={tone} onChange={(v) => setTone(v as GenerateArticleInput["tone"])} options={AI_TONES} />}
        </Field>

        <Field label="Objectif">
          {(id) => <Choice id={id} value={objective} onChange={(v) => setObjective(v as GenerateArticleInput["objective"])} options={AI_OBJECTIVES} />}
        </Field>

        <Field label="Produit DigitalMarket à mettre en avant" hint="Facultatif : l’article respectera le statut démo si applicable.">
          {(id) => (
            <Choice
              id={id}
              value={productSlug}
              onChange={setProductSlug}
              options={[{ value: "__none__", label: "Aucun produit spécifique" }, ...products.map((p) => ({ value: p.slug, label: p.title }))]}
            />
          )}
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="text-xs text-muted-foreground">
          L’article généré n’est jamais publié automatiquement : vous le relisez et choisissez de l’enregistrer en brouillon ou de le publier.
        </p>
        <Button type="submit" size="lg" disabled={busy} className="w-full font-bold sm:w-auto">
          {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Sparkles className="mr-2 size-4" />}
          {busy ? "GÉNÉRATION EN COURS…" : "GÉNÉRER MON ARTICLE AVEC L'IA"}
        </Button>
      </div>
    </form>
  );
}
