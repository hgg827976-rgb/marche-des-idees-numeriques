import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Notice } from "@/components/site/ui";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { UserError, errorMessage } from "@/lib/format";
import { meQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

const DEST = "digitalmarket_after_login";
const safe = (r: unknown) => (typeof r === "string" && /^\/(?![/\\])/.test(r) ? r : undefined);

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = safe(s["redirect"]);
    return r ? { redirect: r } : {};
  },
  head: () =>
    pageHead("Connexion", "Connectez-vous ou créez votre compte DigitalMarket.", { noindex: true }),
  component: Auth,
});

type Mode = "login" | "signup" | "forgot";
const authError = (code: string | undefined) => {
  const map: Record<string, string> = {
    invalid_credentials: "E-mail ou mot de passe incorrect.",
    email_not_confirmed: "Confirmez d’abord votre adresse avec le lien reçu par e-mail.",
    weak_password: "Choisissez un mot de passe plus difficile à deviner.",
    user_already_exists: "Un compte existe déjà avec cet e-mail.",
    over_email_send_rate_limit: "Trop d’envois. Attendez quelques minutes.",
  };
  return new UserError(map[code ?? ""] ?? "La connexion a échoué. Réessayez.");
};

function Auth() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery);
  const [mode, setMode] = useState<Mode>("login");
  const [sent, setSent] = useState("");

  useEffect(() => {
    if (redirect) sessionStorage.setItem(DEST, redirect);
  }, [redirect]);
  useEffect(() => {
    if (!me) return;
    const to = safe(sessionStorage.getItem(DEST)) ?? "/compte";
    sessionStorage.removeItem(DEST);
    void navigate({ to, replace: true });
  }, [me, navigate]);

  const m = useMutation({
    mutationFn: async (f: FormData) => {
      const email = String(f.get("email")).trim();
      const password = String(f.get("password") ?? "");
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw authError(error.code);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { display_name: String(f.get("name")).trim() },
          },
        });
        if (error && error.code !== "user_already_exists") throw authError(error.code);
        if (!data.session)
          setSent(
            `Un lien de confirmation a été demandé pour ${email}. Ouvrez-le pour activer votre compte.`,
          );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw authError(error.code);
        setSent(`Si un compte existe pour ${email}, un lien de réinitialisation lui est envoyé.`);
      }
    },
  });
  const social = useMutation({
    mutationFn: async (provider: "google" | "lovable") => {
      const res = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (res.error) throw new UserError("La connexion n’a pas abouti. Réessayez.");
    },
  });
  const change = (next: Mode) => {
    setMode(next);
    setSent("");
    m.reset();
    social.reset();
  };
  const title = { login: "Connexion", signup: "Créer un compte", forgot: "Mot de passe oublié" }[
    mode
  ];
  const err = m.error ?? social.error;

  return (
    <div className="shell max-w-md py-12 md:py-20">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      {sent ? (
        <div className="mt-6 space-y-4">
          <Notice>{sent}</Notice>
          <Button variant="outline" onClick={() => change("login")}>
            Revenir à la connexion
          </Button>
        </div>
      ) : (
        <>
          {mode !== "forgot" && (
            <div className="mt-8 grid gap-3">
              <Button
                type="button"
                variant="outline"
                className="border-[#747775] bg-[#FFFFFF] font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
                disabled={social.isPending}
                onClick={() => social.mutate("google")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="!size-[18px]">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Continuer avec Google
              </Button>
              <Button
                type="button"
                variant="outline"
                className="font-medium"
                disabled={social.isPending}
                onClick={() => social.mutate("lovable")}
              >
                <LovableMark className="!size-[18px]" /> Continuer avec Lovable
              </Button>
              <p className="pt-3 text-center text-sm text-muted-foreground">ou avec votre e-mail</p>
            </div>
          )}
          <form
            key={mode}
            className="mt-5 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              m.mutate(new FormData(e.currentTarget));
            }}
          >
            {mode === "signup" && (
              <Field label="Nom affiché">
                {(id) => <Input id={id} name="name" required maxLength={80} autoComplete="name" />}
              </Field>
            )}
            <Field label="E-mail">
              {(id) => <Input id={id} name="email" type="email" required autoComplete="email" />}
            </Field>
            {mode !== "forgot" && (
              <Field
                label="Mot de passe"
                {...(mode === "signup" ? { hint: "8 caractères minimum." } : {})}
              >
                {(id) => (
                  <Input
                    id={id}
                    name="password"
                    type="password"
                    required
                    minLength={mode === "signup" ? 8 : 1}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  />
                )}
              </Field>
            )}
            {err && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {errorMessage(err)}
              </p>
            )}
            {mode === "signup" && (
              <p className="text-sm text-muted-foreground">
                Vos données sont utilisées comme décrit dans la{" "}
                <Link to="/confidentialite" className="text-primary underline">
                  politique de confidentialité
                </Link>
                .
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={m.isPending}>
              {m.isPending
                ? "Un instant…"
                : { login: "Se connecter", signup: "Créer mon compte", forgot: "Recevoir un lien" }[
                    mode
                  ]}
            </Button>
          </form>
          <div className="mt-5 flex flex-col items-start gap-1 text-sm">
            {mode === "login" && (
              <Button variant="link" className="px-0" onClick={() => change("forgot")}>
                Mot de passe oublié ?
              </Button>
            )}
            <Button
              variant="link"
              className="px-0"
              onClick={() => change(mode === "login" ? "signup" : "login")}
            >
              {mode === "login" ? "Créer un compte" : "J’ai déjà un compte"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
