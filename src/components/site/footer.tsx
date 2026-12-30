import { Link } from "@tanstack/react-router";
import { openCookieSettings } from "./cookie-banner";
import { Logo } from "./logo";

const COLS = [
  {
    title: "Boutique",
    links: [
      { to: "/catalogue", label: "Catalogue" },
      { to: "/categories", label: "Catégories" },
      { to: "/vendre", label: "Devenir vendeur" },
    ],
  },
  {
    title: "Intelligence artificielle",
    links: [
      { to: "/centre-ia", label: "Centre IA" },
      { to: "/prompts", label: "Prompts IA" },
      { to: "/outils-ia", label: "Outils IA" },
      { to: "/actualites", label: "Actualités et guides" },
      { to: "/communaute", label: "Communauté" },
    ],
  },
  {
    title: "Aide",
    links: [
      { to: "/faq", label: "Questions fréquentes" },
      { to: "/contact", label: "Contact" },
      { to: "/a-propos", label: "À propos" },
      { to: "/remboursement", label: "Remboursement" },
    ],
  },
  {
    title: "Informations légales",
    links: [
      { to: "/mentions-legales", label: "Mentions légales" },
      { to: "/cgv", label: "Conditions de vente" },
      { to: "/confidentialite", label: "Confidentialité" },
      { to: "/cookies", label: "Cookies" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto bg-night text-night-foreground">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.2fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-night-muted">
            Les meilleurs outils numériques, au même endroit.
          </p>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-bold">{c.title}</p>
            <ul className="mt-3 space-y-1 text-sm text-night-muted">
              {c.links.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="inline-block py-1.5 hover:text-night-foreground hover:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              {c.title === "Informations légales" && (
                <li>
                  <button
                    type="button"
                    onClick={openCookieSettings}
                    className="py-1.5 hover:text-night-foreground hover:underline"
                  >
                    Paramètres des cookies
                  </button>
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-night-raised">
        <p className="shell py-5 text-sm text-night-muted">
          Site en préparation : aucun paiement n’est encaissé pour le moment.
        </p>
      </div>
    </footer>
  );
}
