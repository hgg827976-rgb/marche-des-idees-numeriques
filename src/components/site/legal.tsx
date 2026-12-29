import type { ReactNode } from "react";
import { Notice } from "./ui";

export function LegalPage({ title, warn, children }: { title: string; warn: string; children: ReactNode }) {
  return (
    <div className="shell max-w-3xl py-10 md:py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <div className="mt-6"><Notice tone="warning"><strong>Document à faire valider.</strong> {warn}</Notice></div>
      <div className="mt-10 space-y-10 leading-relaxed [&_h2]:text-xl [&_h2]:font-extrabold [&_li]:mt-2 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </div>
  );
}
export const Todo = ({ v }: { v: string | undefined }) =>
  v ? <>{v}</> : <span className="rounded-sm bg-warning-soft px-1.5 py-0.5 text-sm font-semibold text-warning">À compléter</span>;
