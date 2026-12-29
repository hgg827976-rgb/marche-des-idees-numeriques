import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { needsAnswer, onConsentChange, readChoice, saveChoices } from "@/lib/consent";

const OPEN = "open-cookie-settings";
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));

export function CookieBanner() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const reading = path === "/confidentialite" || path === "/cookies";
  const [ask, setAsk] = useState(false);
  const [settings, setSettings] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const modal = ask && !reading && !settings;

  useEffect(() => {
    const check = () => void needsAnswer(["analytics"]).then(setAsk);
    check();
    const open = () => setSettings(true);
    window.addEventListener(OPEN, open);
    const off = onConsentChange(check);
    return () => {
      window.removeEventListener(OPEN, open);
      off();
    };
  }, []);

  useEffect(() => {
    if (!ask || settings) return;
    const app = document.getElementById("app-shell");
    if (modal) {
      app?.setAttribute("inert", "");
      document.body.style.overflow = "hidden";
      panel.current?.focus();
      return () => {
        app?.removeAttribute("inert");
        document.body.style.overflow = "";
      };
    }
    const pad = () => {
      document.body.style.paddingBottom = `${panel.current?.offsetHeight ?? 0}px`;
    };
    pad();
    window.addEventListener("resize", pad);
    return () => {
      window.removeEventListener("resize", pad);
      document.body.style.paddingBottom = "";
    };
  }, [ask, modal, settings]);

  const answer = (choice: "granted" | "denied") => {
    saveChoices({ analytics: choice });
    setAsk(false);
    setSettings(false);
  };

  return (
    <>
      {ask && !settings && (
        <div className={modal ? "fixed inset-0 z-50 grid place-items-center bg-night/70 p-4" : "fixed inset-x-0 bottom-0 z-50"}>
          <div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-labelledby="cookies-titre"
            aria-describedby="cookies-texte"
            {...(modal ? { "aria-modal": true } : {})}
            className={`w-full bg-card p-6 text-card-foreground shadow-2xl outline-hidden ${modal ? "max-w-lg rounded-xl" : "border-t"}`}
          >
            <h2 id="cookies-titre" className="text-xl font-extrabold">Vos choix de confidentialité</h2>
            <p id="cookies-texte" className="mt-3 text-sm text-muted-foreground">
              Nous comptons les visites sans vous identifier. Si vous acceptez, nous mesurons aussi les clics. Cela nous aide à améliorer le site.{" "}
              <Link to="/confidentialite" className="font-medium text-primary underline">Politique de confidentialité</Link>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button onClick={() => answer("denied")}>Tout refuser</Button>
              <Button onClick={() => answer("granted")}>Tout accepter</Button>
            </div>
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setSettings(true)}>Paramètres des cookies</Button>
          </div>
        </div>
      )}
      <SettingsDialog open={settings} onOpenChange={setSettings} onSave={answer} />
    </>
  );
}

function SettingsDialog({ open, onOpenChange, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; onSave: (c: "granted" | "denied") => void }) {
  const [analytics, setAnalytics] = useState(false);
  const [gpc, setGpc] = useState(false);
  useEffect(() => {
    if (!open) return;
    setAnalytics(readChoice("analytics") === "granted");
    setGpc("globalPrivacyControl" in navigator && navigator.globalPrivacyControl === true);
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Paramètres des cookies</DialogTitle>
          <DialogDescription>Vous pouvez modifier ce choix à tout moment depuis le bas de page.</DialogDescription>
        </DialogHeader>
        <div className="divide-y">
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="font-semibold">Nécessaires</p>
              <p className="text-sm text-muted-foreground">Connexion, panier, sécurité et mémorisation de ce choix.</p>
            </div>
            <span className="shrink-0 text-sm font-semibold">Toujours actifs</span>
          </div>
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <label htmlFor="cookie-analytics" className="font-semibold">Mesure d’audience, fournie par Lovable</label>
              <p className="text-sm text-muted-foreground">Mesure les clics. En cas de refus, nous comptons les visites sans vous identifier.</p>
              {gpc && <p className="mt-1 text-sm font-medium">Le signal de confidentialité de votre navigateur s’applique.</p>}
            </div>
            <Switch id="cookie-analytics" checked={!gpc && analytics} disabled={gpc} onCheckedChange={setAnalytics} />
          </div>
        </div>
        <Button onClick={() => onSave(analytics && !gpc ? "granted" : "denied")}>Enregistrer mes choix</Button>
      </DialogContent>
    </Dialog>
  );
}
