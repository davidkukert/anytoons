import { Elysia } from "elysia";
import { and, db, desc, eq, inArray, titles, watchlist } from "@anytoons/db";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";
import { hydrateTitleSummaries } from "./catalog";

export const watchlistRoutes = new Elysia({ prefix: "/api/watchlist" })
  .get("/", async ({ request, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      return { items: [] };
    }

    const entries = await db
      .select()
      .from(watchlist)
      .where(eq(watchlist.profileId, activeProfile.id))
      .orderBy(desc(watchlist.createdAt));

    if (entries.length === 0) {
      return { items: [] };
    }

    const titleRows = await db
      .select()
      .from(titles)
      .where(
        inArray(
          titles.id,
          entries.map((e) => e.titleId)
        )
      );

    const hydrated = await hydrateTitleSummaries(titleRows);
    const byId = new Map(hydrated.map((t) => [t.id, t]));
    const ordered = entries
      .map((e) => byId.get(e.titleId))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));

    return { items: ordered };
  })
  .post("/:titleId", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Faça login para salvar na Minha Lista." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      set.status = 400;
      return { error: "Selecione um perfil primeiro." };
    }

    await db
      .insert(watchlist)
      .values({
        profileId: activeProfile.id,
        titleId: params.titleId,
      })
      .onConflictDoNothing();

    return { ok: true, inWatchlist: true };
  })
  .delete("/:titleId", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      return { ok: true, inWatchlist: false };
    }

    await db
      .delete(watchlist)
      .where(
        and(
          eq(watchlist.profileId, activeProfile.id),
          eq(watchlist.titleId, params.titleId)
        )
      );

    return { ok: true, inWatchlist: false };
  });
