import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getGithubPullRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ page: z.number().int().min(1).max(10000) }).parse(data))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { readGithubPullRequests } = await import("./github.server");
    return readGithubPullRequests(
      async () => context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      data.page,
    );
  });
