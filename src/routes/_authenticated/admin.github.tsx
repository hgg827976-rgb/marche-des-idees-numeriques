import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, GitPullRequest, RefreshCw } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Empty, Notice, PageTitle, Pill, RouteError } from "@/components/site/ui";
import { getGithubPullRequests } from "@/lib/github.functions";
import { pageHead } from "@/lib/seo";

const safePage = (page: number) => Math.max(1, Math.min(10000, page));
const options = (page: number) => queryOptions({
  queryKey: ["admin", "github", page],
  queryFn: () => getGithubPullRequests({ data: { page } }),
  staleTime: 60_000,
  retry: false,
  refetchOnWindowFocus: false,
});
const STATUS = {
  open: { label: "Ouverte", tone: "success" },
  closed: { label: "Fermée", tone: "neutral" },
  merged: { label: "Fusionnée", tone: "info" },
  draft: { label: "Brouillon", tone: "warning" },
} as const;

export const Route = createFileRoute("/_authenticated/admin/github")({
  validateSearch: z.object({ page: z.number().int().default(1).catch(1) }),
  loaderDeps: ({ search }) => ({ page: safePage(search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(options(deps.page)),
  head: () => pageHead("Pull requests GitHub", "Suivi en lecture seule des propositions de modification du code de DigitalMarket.", { noindex: true }),
  errorComponent: RouteError,
  notFoundComponent: () => <Empty title="Page introuvable" />,
  component: GithubPage,
});

function GithubPage() {
  const page = safePage(Route.useSearch().page);
  const navigate = Route.useNavigate();
  const load = useServerFn(getGithubPullRequests);
  const query = useSuspenseQuery({ ...options(page), queryFn: () => load({ data: { page } }) });
  const { rows, error, status, hasNext } = query.data;
  return (
    <div className="space-y-6">
      <PageTitle title="Pull requests GitHub" intro="Les propositions de modification du code, sans intervenir sur le dépôt." action={
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className="size-4" />Actualiser</Button>
      } />
      <div className="rounded-lg border bg-card p-5">
        <div className="flex items-center gap-2 font-bold"><GitPullRequest className="size-5 shrink-0 text-primary" /><span>Dépôt connecté</span><Pill>Lecture seule</Pill></div>
        <a href="https://github.com/hgg827976-rgb/marche-des-idees-numeriques" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block break-all text-sm text-primary underline">hgg827976-rgb/marche-des-idees-numeriques</a>
        <p className="mt-2 text-sm text-muted-foreground">Ouvertes, fermées et fusionnées, triées par dernière mise à jour. Aucun changement, commentaire ou fusion depuis DigitalMarket.</p>
      </div>
      {error ? <div role="alert"><Notice tone="warning">{error}{status && <span className="mt-1 block">Réponse GitHub : {status}.</span>}</Notice></div> : rows.length === 0 ? (
        <Empty title={page === 1 ? "Aucune pull request pour le moment" : "Aucune pull request sur cette page"}>Les propositions apparaîtront ici lorsqu’elles seront créées sur GitHub.</Empty>
      ) : <ul className="divide-y rounded-lg border bg-card px-5" aria-label="Pull requests">
        {rows.map((pull) => <li key={pull.number} className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">#{pull.number}</span><Pill tone={STATUS[pull.status].tone}>{STATUS[pull.status].label}</Pill></div>
            <h2 className="break-words font-bold">{pull.title}</h2>
            <p className="mt-1 break-words text-sm text-muted-foreground">Par {pull.author} · Mise à jour le {new Date(pull.updatedAt).toLocaleDateString("fr-BE")}</p>
          </div>
          <a href={pull.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline" aria-label={`Voir la pull request ${pull.number} sur GitHub`}>Voir sur GitHub<ExternalLink className="size-4" /></a>
        </li>)}
      </ul>}
      {(page > 1 || hasNext) && <nav aria-label="Pagination GitHub" className="flex flex-wrap items-center justify-center gap-3">
        <Button variant="outline" disabled={page <= 1 || query.isFetching} onClick={() => void navigate({ search: { page: page - 1 } })}>Précédent</Button>
        <span className="text-sm">Page {page}</span>
        <Button variant="outline" disabled={!hasNext || page >= 10000 || query.isFetching} onClick={() => void navigate({ search: { page: page + 1 } })}>Suivant</Button>
      </nav>}
    </div>
  );
}
