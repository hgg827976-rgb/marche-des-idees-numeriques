import { useId, type ReactNode } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { AlertTriangle, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS, type Tone } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONES: Record<Tone, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  info: "bg-accent text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive/10 text-destructive",
};
export const Pill = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cn("inline-flex shrink-0 items-center rounded-sm px-2 py-1 text-xs font-semibold", TONES[tone])}>
    {children}
  </span>
);
export const StatusPill = ({ status }: { status: string }) => {
  const s = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Pill tone={s.tone}>{s.label}</Pill>;
};

export function PageTitle({ title, intro, action }: { title: string; intro?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-muted-foreground">{intro}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export const Notice = ({ tone = "info", children }: { tone?: "info" | "warning"; children: ReactNode }) => (
  <div className={cn("flex gap-3 rounded-md p-4 text-sm", TONES[tone], tone === "info" && "text-foreground")}>
    {tone === "warning" ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0 text-primary" />}
    <div className="min-w-0">{children}</div>
  </div>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-lg bg-secondary px-6 py-12 text-center">
    <p className="text-lg font-bold">{title}</p>
    {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{children}</div>}
  </div>
);

export const Loading = () => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground" role="status">
    <Loader2 className="size-4 animate-spin" /> Chargement…
  </div>
);

export const LoadError = ({ onRetry }: { onRetry: () => void }) => (
  <div className="rounded-lg bg-secondary px-6 py-12 text-center" role="alert">
    <p className="font-bold">Le chargement a échoué.</p>
    <Button variant="outline" className="mt-4" onClick={onRetry}>
      Réessayer
    </Button>
  </div>
);
export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="shell py-20">
      <LoadError
        onRetry={() => {
          void router.invalidate();
          reset();
        }}
      />
    </div>
  );
}

/** Affiche le bon état d'une requête, puis les données. */
export function QueryView<T>({
  query,
  children,
}: {
  query: { data: T | undefined; isError: boolean; refetch: () => unknown };
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <LoadError onRetry={() => void query.refetch()} />;
  return <Loading />;
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Choice({
  id,
  value,
  onChange,
  options,
  placeholder = "Choisir",
  label,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  label?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger {...(id ? { id } : {})} {...(label ? { "aria-label": label } : {})}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="border-t-2 border-foreground pt-3">
    <p className="text-3xl font-extrabold tabular-nums">{value}</p>
    <p className="mt-1 text-sm text-muted-foreground">{label}</p>
  </div>
);
