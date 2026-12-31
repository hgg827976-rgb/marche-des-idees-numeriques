import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCart } from "@/lib/cart";
import { meQuery } from "@/lib/queries";
import { useSignOut } from "@/hooks/use-sign-out";
import { Logo } from "./logo";

const NAV = [
  { to: "/catalogue", label: "Catalogue" },
  { to: "/centre-ia", label: "Centre IA" },
  { to: "/prompts", label: "Prompts" },
  { to: "/actualites", label: "Actualités" },
  { to: "/vendre", label: "Vendre" },
] as const;

const iconBtn =
  "relative inline-flex size-11 items-center justify-center rounded-xl text-night-muted transition-colors hover:bg-white/10 hover:text-night-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-sky";

export function SearchBar({
  className,
  big,
  onDone,
}: {
  className?: string;
  big?: boolean;
  onDone?: () => void;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onDone?.();
    void navigate({ to: "/catalogue", search: q.trim() ? { q: q.trim() } : {} });
  };
  return (
    <form role="search" onSubmit={submit} className={className}>
      <div
        className={`flex items-center rounded-xl border border-border/70 bg-card text-card-foreground shadow-sm transition-shadow focus-within:ring-3 focus-within:ring-sky ${big ? "h-14" : "h-10"}`}
      >
        <Search className="ml-3 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Rechercher un produit"
          placeholder={big ? "Budget, prompts, présentation…" : "Rechercher"}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-hidden placeholder:text-muted-foreground"
        />
        {big && (
          <button
            type="submit"
            className="mr-1.5 h-11 shrink-0 rounded-sm bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Chercher
          </button>
        )}
      </div>
    </form>
  );
}

export function Header() {
  const cart = useCart();
  const { data: me } = useQuery(meQuery);
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-night/95 text-night-foreground shadow-sm backdrop-blur-xl">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3 focus:text-card-foreground"
      >
        Aller au contenu
      </a>
      <div className="shell flex h-16 items-center gap-2 md:gap-4">
        <Link
          to="/"
          className="shrink-0 rounded-xl focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-sky"
        >
          <Logo />
        </Link>
        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-3 lg:flex xl:gap-4"
        >
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-lg px-2 py-2 text-sm font-medium text-night-muted transition-colors hover:bg-white/5 hover:text-night-foreground"
              activeProps={{
                className:
                  "rounded-lg bg-white/10 px-2 py-2 text-sm font-semibold text-night-foreground",
              }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <SearchBar className="ml-auto hidden w-44 lg:block xl:w-56" />
        <div className="ml-auto flex items-center md:ml-0">
          {me ? (
            <DropdownMenu>
              <DropdownMenuTrigger className={iconBtn} aria-label="Mon compte">
                <UserRound className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="truncate">
                  {me.displayName || me.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/compte">Mes commandes</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/compte/bibliotheque">Ma bibliothèque</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/compte/profil">Mon profil</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/vendeur">Espace vendeur</Link>
                </DropdownMenuItem>
                {me.isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">Administration</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>Se déconnecter</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link to="/auth" className={`${iconBtn} sm:w-auto sm:px-3 sm:text-sm sm:font-semibold`}>
              <UserRound className="size-5 sm:hidden" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Se connecter</span>
            </Link>
          )}
          <Link
            to="/panier"
            className={iconBtn}
            aria-label={`Panier, ${cart.length} produit${cart.length > 1 ? "s" : ""}`}
          >
            <ShoppingBag className="size-5" />
            {cart.length > 0 && (
              <span className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {cart.length}
              </span>
            )}
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className={`${iconBtn} lg:hidden`} aria-label="Ouvrir le menu">
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent className="border-night-raised bg-night text-night-foreground">
              <SheetHeader>
                <SheetTitle className="text-left text-night-foreground">Menu</SheetTitle>
                <SheetDescription className="sr-only">Navigation du site</SheetDescription>
              </SheetHeader>
              <SearchBar className="mt-6" onDone={() => setOpen(false)} />
              <nav aria-label="Menu mobile" className="mt-6 flex flex-col">
                {[
                  ...NAV,
                  { to: "/outils-ia", label: "Outils IA" } as const,
                  { to: "/communaute", label: "Communauté" } as const,
                  { to: "/categories", label: "Catégories" } as const,
                  { to: "/guides", label: "Guides" } as const,
                  { to: "/faq", label: "Aide" } as const,
                  { to: "/contact", label: "Contact" } as const,
                ].map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className="border-b border-night-raised py-4 text-lg font-bold transition-colors hover:text-sky"
                  >
                    {n.label}
                  </Link>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
