import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Empty, QueryView } from "./ui";

interface Paged<T> {
  query: { data: { rows: T[]; total: number } | undefined; isError: boolean; refetch: () => unknown };
  page: number;
  pages: number;
  setPage: (p: number) => void;
}
export function PagedList<T extends { id: string }>({ list, empty, children }: { list: Paged<T>; empty: string; children: (row: T) => ReactNode }) {
  return (
    <QueryView query={list.query}>
      {({ rows }) => (
        <>
          {rows.length === 0 ? <Empty title={empty} /> : <ul className="divide-y border-y">{rows.map((r) => <li key={r.id} className="py-4">{children(r)}</li>)}</ul>}
          {list.pages > 1 && (
            <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
              <Button variant="outline" size="sm" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>Précédent</Button>
              <span className="text-sm tabular-nums">Page {list.page} sur {list.pages}</span>
              <Button variant="outline" size="sm" disabled={list.page >= list.pages} onClick={() => list.setPage(list.page + 1)}>Suivant</Button>
            </nav>
          )}
        </>
      )}
    </QueryView>
  );
}
export const Row = ({ main, sub, aside }: { main: ReactNode; sub?: ReactNode; aside?: ReactNode }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <div className="break-words font-bold">{main}</div>
      {sub && <div className="mt-1 break-words text-sm text-muted-foreground">{sub}</div>}
    </div>
    {aside && <div className="flex shrink-0 flex-wrap items-center gap-2">{aside}</div>}
  </div>
);
