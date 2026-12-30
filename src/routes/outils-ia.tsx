import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Info, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageTitle } from "@/components/site/ui";
import { pageHead } from "@/lib/seo";

const TOOLS = [
  { name: "ChatGPT", publisher: "OpenAI", category: "Assistant IA", url: "https://chatgpt.com/" },
  { name: "Claude", publisher: "Anthropic", category: "Assistant IA", url: "https://claude.ai/" },
  {
    name: "Gemini",
    publisher: "Google",
    category: "Assistant IA",
    url: "https://gemini.google.com/",
  },
];

export const Route = createFileRoute("/outils-ia")({
  head: () =>
    pageHead(
      "Annuaire des outils IA",
      "Liens officiels vers des outils d’intelligence artificielle. Vérifiez les tarifs et fonctions auprès de leurs éditeurs.",
    ),
  component: AiTools,
});

function AiTools() {
  const [query, setQuery] = useState("");
  const tools = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    return TOOLS.filter((tool) =>
      `${tool.name} ${tool.publisher} ${tool.category}`.toLocaleLowerCase("fr").includes(needle),
    );
  }, [query]);

  return (
    <div className="shell max-w-5xl py-10 md:py-14">
      <PageTitle
        title="Annuaire des outils IA"
        intro="Accédez aux sites officiels. Les offres, tarifs et fonctionnalités peuvent évoluer : vérifiez-les directement auprès de chaque éditeur."
      />
      <label className="relative mt-7 block max-w-xl">
        <Search
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un nom ou une catégorie"
          className="pl-9"
          aria-label="Rechercher dans l’annuaire des outils IA"
        />
      </label>
      <div className="mt-5 flex items-start gap-3 rounded-xl border bg-secondary/60 p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Les tarifs, options gratuites et fonctions ne sont pas renseignés ici tant qu’ils n’ont
          pas été vérifiés. Les liens conduisent aux sites des éditeurs; leurs conditions et
          politiques de confidentialité s’appliquent.
        </p>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <li key={tool.name} className="rounded-2xl border bg-card p-5 shadow-sm">
            <Badge variant="secondary">{tool.category}</Badge>
            <h2 className="mt-3 text-xl font-bold">{tool.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Éditeur : {tool.publisher}</p>
            <a
              href={tool.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              Site officiel <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only">(s’ouvre dans un nouvel onglet)</span>
            </a>
          </li>
        ))}
      </ul>
      {tools.length === 0 && (
        <p className="mt-8 rounded-xl border p-6 text-center text-muted-foreground">
          Aucun outil ne correspond à cette recherche.
        </p>
      )}
    </div>
  );
}
