import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/lib/format";

const SIZE = 30;
interface Res<T> {
  data: T[] | null;
  error: unknown;
  count: number | null;
}

/** Liste paginée ; `load` reçoit les bornes à passer à `.range()`. */
export function usePaged<T>(key: readonly unknown[], load: (from: number, to: number) => PromiseLike<Res<T>>) {
  const id = JSON.stringify(key);
  const [state, setState] = useState({ id, page: 1 });
  const page = state.id === id ? state.page : 1;
  const query = useQuery({
    queryKey: [...key, "page", page],
    queryFn: async () => {
      const { data, error, count } = await load((page - 1) * SIZE, page * SIZE - 1);
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
    placeholderData: keepPreviousData,
  });
  return {
    query,
    page,
    pages: Math.max(1, Math.ceil((query.data?.total ?? 0) / SIZE)),
    setPage: (p: number) => setState({ id, page: p }),
  };
}

/** Écriture simple : vérifie l'erreur, affiche le résultat et rafraîchit les listes. */
export function useAction<V>(run: (v: V) => PromiseLike<{ error: unknown }>, done: string, after?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: V) => {
      const { error } = await run(v);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(done);
      after?.();
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
