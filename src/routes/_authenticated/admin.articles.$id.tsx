import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArticleEditor } from "@/components/site/article-editor";
import { Empty, PageTitle, QueryView } from "@/components/site/ui";
import { loadArticle } from "@/lib/article-store";
import { EMPTY_ARTICLE } from "@/lib/articles";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/articles/$id")({ component: Edit });
function Edit() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  const isNew = id === "nouveau";
  const me = useQuery(meQuery);
  // Clé distincte des listes : un rafraîchissement en arrière-plan ne remplace jamais la saisie en cours.
  const query = useQuery({ queryKey: ["article-edit", id], enabled: !isNew, queryFn: () => loadArticle(id), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false });
  return (
    <div className="max-w-4xl">
      <Link to="/admin/articles" className="text-sm font-medium text-primary hover:underline">Tous les articles</Link>
      <div className="mb-6 mt-3"><PageTitle title={isNew ? "Nouvel article" : "Modifier l’article"} /></div>
      {isNew ? (
        <QueryView query={me}>{(m) => <ArticleEditor isNew initial={{ ...EMPTY_ARTICLE, authorName: m?.displayName ?? "" }} onSaved={(s) => void navigate({ to: "/admin/articles/$id", params: { id: s.id! }, replace: true, ignoreBlocker: true })} />}</QueryView>
      ) : (
        <QueryView query={query}>{(a) => (a ? <ArticleEditor key={a.id} isNew={false} initial={a} onSaved={() => undefined} /> : <Empty title="Article introuvable" />)}</QueryView>
      )}
    </div>
  );
}
