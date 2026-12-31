import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { Empty, PageTitle } from "@/components/site/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROMPT_CATEGORIES, PROMPTS } from "@/lib/prompts";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/prompts")({
  head: () =>
    pageHead(
      "Bibliothèque de prompts IA",
      "Recherchez, copiez et enregistrez des modèles de prompts à adapter à vos besoins.",
    ),
  component: PromptLibrary,
});

function PromptLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Toutes");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("digitalmarket.prompt-favorites");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((id) => typeof id === "string")) {
          setFavorites(parsed.filter((id) => PROMPTS.some((prompt) => prompt.id === id)));
        }
      }
    } catch {
      toast.error("Les favoris enregistrés sur cet appareil ne sont pas accessibles.");
    }
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    return PROMPTS.filter((prompt) => {
      const matchesCategory = category === "Toutes" || prompt.category === category;
      const matchesQuery =
        !needle ||
        [prompt.title, prompt.description, prompt.category, ...prompt.keywords]
          .join(" ")
          .toLocaleLowerCase("fr")
          .includes(needle);
      return matchesCategory && matchesQuery && (!favoritesOnly || favorites.includes(prompt.id));
    });
  }, [category, favorites, favoritesOnly, query]);

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    try {
      window.localStorage.setItem("digitalmarket.prompt-favorites", JSON.stringify(next));
      setFavorites(next);
    } catch {
      toast.error("Impossible d’enregistrer ce favori sur cet appareil.");
    }
  };

  const copyPrompt = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Prompt copié.");
    } catch {
      toast.error("La copie automatique est indisponible. Sélectionnez le texte pour le copier.");
    }
  };

  return (
    <div className="shell py-10 md:py-14">
      <PageTitle
        title="Bibliothèque de prompts"
        intro="Des modèles à personnaliser. Relisez et vérifiez les réponses obtenues avec votre outil IA."
      />
      <div className="mt-7 grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem_auto]">
        <label className="relative">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un prompt ou un mot-clé"
            className="pl-9"
            aria-label="Rechercher dans les prompts"
          />
        </label>
        <label className="sr-only" htmlFor="prompt-category">
          Filtrer par catégorie
        </label>
        <select
          id="prompt-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="Toutes">Toutes les catégories</option>
          {PROMPT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant={favoritesOnly ? "default" : "outline"}
          onClick={() => setFavoritesOnly((value) => !value)}
          aria-pressed={favoritesOnly}
        >
          <Star className="size-4" aria-hidden="true" /> Favoris
        </Button>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        {filtered.length} modèle{filtered.length === 1 ? "" : "s"} · favoris enregistrés sur cet
        appareil uniquement
      </p>
      {filtered.length === 0 ? (
        <div className="mt-6">
          <Empty
            title={
              favoritesOnly && favorites.length === 0
                ? "Aucun favori enregistré"
                : "Aucun prompt trouvé"
            }
          >
            Essayez un autre terme ou une autre catégorie.
          </Empty>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {filtered.map((prompt) => {
            const isFavorite = favorites.includes(prompt.id);
            return (
              <article
                key={prompt.id}
                className="flex min-w-0 flex-col rounded-2xl border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge variant="secondary">{prompt.category}</Badge>
                    <h2 className="mt-3 text-xl font-bold">{prompt.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                    aria-pressed={isFavorite}
                    onClick={() => toggleFavorite(prompt.id)}
                  >
                    <Star
                      className={`size-4 ${isFavorite ? "fill-current text-primary" : ""}`}
                      aria-hidden="true"
                    />
                  </Button>
                </div>
                <p className="mt-4 flex-1 whitespace-pre-line rounded-xl bg-secondary/70 p-4 text-sm leading-relaxed">
                  {prompt.content}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5" aria-label="Mots-clés">
                    {prompt.keywords.map((keyword) => (
                      <Badge key={keyword} variant="outline">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void copyPrompt(prompt.content)}
                  >
                    <Copy className="size-4" aria-hidden="true" /> Copier
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
