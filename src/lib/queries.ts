import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  getCategories,
  getProduct,
  getSettings,
  listFormats,
  listGuides,
  listProducts,
} from "./catalog.functions";
import { getArticle, listNews, listTopics } from "./news.functions";

export interface CatalogFilters {
  q?: string;
  category?: string;
  format?: string;
  max?: number;
  sort?: string;
  page?: number;
  featured?: boolean;
}
export const categoriesQuery = queryOptions({
  queryKey: ["public", "categories"],
  queryFn: () => getCategories(),
  staleTime: 60_000,
});
export const formatsQuery = queryOptions({
  queryKey: ["public", "formats"],
  queryFn: () => listFormats(),
  staleTime: 60_000,
});
export const productsQuery = (f: CatalogFilters) =>
  queryOptions({
    queryKey: ["public", "products", f],
    queryFn: () => listProducts({ data: f }),
    staleTime: 30_000,
  });
export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["public", "product", slug],
    queryFn: () => getProduct({ data: { slug } }),
    staleTime: 30_000,
  });
export const settingsQuery = queryOptions({
  queryKey: ["public", "settings"],
  queryFn: () => getSettings(),
  staleTime: 60_000,
});
export const guidesQuery = queryOptions({
  queryKey: ["public", "guides"],
  queryFn: () => listGuides(),
  staleTime: 30_000,
});
export const guideQuery = (slug: string) =>
  queryOptions({
    queryKey: ["public", "guide", slug],
    queryFn: () => getArticle({ data: { slug, section: "guide" } }),
    staleTime: 30_000,
  });

export const topicsQuery = queryOptions({ queryKey: ["public", "topics"], queryFn: () => listTopics(), staleTime: 60_000 });
export interface NewsFilters { q?: string; topic?: string; days?: number; sort?: string; page?: number; size?: number }
export const newsQuery = (f: NewsFilters) =>
  queryOptions({ queryKey: ["public", "news", f], queryFn: () => listNews({ data: f }), staleTime: 30_000 });
export const newsArticleQuery = (slug: string) =>
  queryOptions({ queryKey: ["public", "news-article", slug], queryFn: () => getArticle({ data: { slug, section: "actualite" } }), staleTime: 30_000 });

/** Personne connectée et rôles : sert à l'affichage ; les droits réels sont appliqués en base. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const [profile, roles] = await Promise.all([
      supabase.from("profiles").select("display_name, country, email").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (roles.error) throw roles.error;
    return {
      id: user.id,
      email: user.email ?? "",
      displayName: profile.data?.display_name ?? "",
      country: profile.data?.country ?? null,
      isAdmin: roles.data.some((r) => r.role === "admin"),
      isEditor: roles.data.some((r) => r.role === "editor"),
      isSeller: roles.data.some((r) => r.role === "seller"),
      hasPassword: user.identities?.some((i) => i.provider === "email") ?? false,
    };
  },
  staleTime: 60_000,
});
