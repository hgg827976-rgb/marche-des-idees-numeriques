import { z } from "zod";

const REPOSITORY = "hgg827976-rgb/marche-des-idees-numeriques";
const pullSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  state: z.enum(["open", "closed"]),
  merged_at: z.string().nullable(),
  draft: z.boolean().optional(),
  user: z.object({ login: z.string() }).nullable(),
  updated_at: z.string(),
});

type AdminCheck = () => Promise<{ data: boolean | null; error: unknown }>;
export async function readGithubPullRequests(
  checkAdmin: AdminCheck,
  page: number,
  fetcher: typeof fetch = fetch,
) {
  // Vérifier le rôle avec le client de l'appelant, avant toute lecture de secret ou de GitHub.
  const role = await checkAdmin();
  if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");
  const apiKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GITHUB_API_KEY"];
  const no = (error: string, status: number | null = null) => ({
    rows: [], hasNext: false, error, status,
  });
  if (!apiKey || !connectionKey) return no("La connexion GitHub n’est pas configurée.");
  try {
    const response = await fetcher(
      `https://connector-gateway.lovable.dev/github/repos/${REPOSITORY}/pulls?state=all&sort=updated&direction=desc&per_page=20&page=${page}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "X-Connection-Api-Key": connectionKey,
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      const body = await response.text();
      console.error(`[GitHub] HTTP ${response.status}: ${body}`);
      const message = response.status === 401
        ? "La connexion GitHub a expiré. Reconnectez-la dans les réglages des connexions Lovable."
        : response.status === 404
          ? "Le dépôt est introuvable ou n’est pas accessible à la connexion GitHub."
          : response.status === 403 || response.status === 429
            ? "GitHub refuse temporairement la lecture ou limite les requêtes. Vérifiez les droits de la connexion et réessayez plus tard."
            : "GitHub est momentanément indisponible. Réessayez.";
      return no(message, response.status);
    }
    const pulls = z.array(pullSchema).max(20).parse(await response.json());
    return {
      rows: pulls.map((pull) => ({
        number: pull.number,
        title: pull.title,
        author: pull.user?.login ?? "Compte supprimé",
        status: pull.merged_at ? "merged" as const : pull.state === "closed" ? "closed" as const : pull.draft ? "draft" as const : "open" as const,
        updatedAt: pull.updated_at,
        url: `https://github.com/${REPOSITORY}/pull/${pull.number}`,
      })),
      hasNext: /<[^>]+>;\s*rel="next"/.test(response.headers.get("link") ?? ""),
      error: null,
      status: response.status,
    };
  } catch (error) {
    console.error("[GitHub] Lecture impossible", error instanceof Error ? error.name : "Erreur");
    return no("Impossible de charger les pull requests. Réessayez.");
  }
}
