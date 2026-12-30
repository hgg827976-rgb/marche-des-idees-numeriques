<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Règles du projet
- Les règles métier et droits vivent en base (RLS + fonctions SQL) : l'interface n'est jamais la barrière de sécurité.
- Tout changement d'état de paiement passe par `apply_payment_event` (service serveur uniquement), pour garder l'idempotence.
- Prix, remises et disponibilité sont calculés par `quote_order` / `create_order`, jamais par le navigateur.
- GitHub monitoring uses server-only gateway GET calls after a caller-scoped `has_role` admin check; never expose connection credentials or add repository writes, to preserve read-only access.
- The CV generator calls Lovable AI Gateway only through an authenticated server function, after an atomic quota claim in the database, because each call spends the owner's credits; the app never stores CV content, and name/contact fields never reach the model, because gateway request logs may keep a copy of what is sent.
- Studio IA calls Google Gemini (and future free-tier providers) through server-only adapters after a caller-scoped `has_role` admin check, persisting history in `ai_generations` and reusing `guides` without auto-publishing or consuming Lovable AI credits.
