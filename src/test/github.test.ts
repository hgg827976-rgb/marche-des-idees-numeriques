import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readGithubPullRequests } from "@/lib/github.server";

const admin = async () => ({ data: true, error: null });
const pull = (state: "open" | "closed", merged_at: string | null = null, draft = false) => ({
  number: 12, title: "Proposition de test", state, merged_at, draft,
  user: { login: "auteur-test" }, updated_at: "2026-12-30T13:00:00Z",
});
describe("suivi GitHub en lecture seule", () => {
  beforeEach(() => {
    vi.stubEnv("LOVABLE_API_KEY", "test-lovable");
    vi.stubEnv("GITHUB_API_KEY", "test-connexion");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  it("refuse un non-administrateur avant tout appel GitHub", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(readGithubPullRequests(async () => ({ data: false, error: null }), 1, fetcher)).rejects.toThrow("administrateurs");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("refuse une vérification de rôle en échec", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(readGithubPullRequests(async () => ({ data: true, error: "échec" }), 1, fetcher)).rejects.toThrow("administrateurs");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("utilise seulement GET vers le dépôt autorisé et suit la pagination", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify([pull("open")]), { headers: { link: '<https://api.github.com/repos/test/pulls?page=3>; rel="next"' } }));
    const result = await readGithubPullRequests(admin, 2, fetcher);
    expect(fetcher).toHaveBeenCalledWith("https://connector-gateway.lovable.dev/github/repos/hgg827976-rgb/marche-des-idees-numeriques/pulls?state=all&sort=updated&direction=desc&per_page=20&page=2", expect.objectContaining({ method: "GET" }));
    expect(result).toMatchObject({ hasNext: true, error: null, rows: [{ status: "open", author: "auteur-test", url: "https://github.com/hgg827976-rgb/marche-des-idees-numeriques/pull/12" }] });
    expect(JSON.stringify(result)).not.toContain("test-connexion");
  });
  it("distingue ouverte, fermée, fusionnée et brouillon", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify([pull("open"), pull("closed"), pull("closed", "2026-12-30"), pull("open", null, true)])));
    expect((await readGithubPullRequests(admin, 1, fetcher)).rows.map((r) => r.status)).toEqual(["open", "closed", "merged", "draft"]);
  });
  it("renvoie un état vide réel sans inventer de propositions", async () => {
    const result = await readGithubPullRequests(admin, 1, vi.fn<typeof fetch>().mockResolvedValue(new Response("[]")));
    expect(result).toMatchObject({ rows: [], error: null, hasNext: false });
  });
  it("signale une connexion absente sans appeler GitHub", async () => {
    vi.stubEnv("GITHUB_API_KEY", "");
    const fetcher = vi.fn<typeof fetch>();
    expect(await readGithubPullRequests(admin, 1, fetcher)).toMatchObject({ rows: [], error: "La connexion GitHub n’est pas configurée." });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("conserve le statut d’erreur sans retourner la réponse privée du fournisseur", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await readGithubPullRequests(admin, 1, vi.fn<typeof fetch>().mockResolvedValue(new Response('{"message":"détail fournisseur"}', { status: 401 })));
    expect(result).toMatchObject({ rows: [], status: 401 });
    expect(result.error).toContain("expiré");
    expect(JSON.stringify(result)).not.toContain("détail fournisseur");
  });
});
