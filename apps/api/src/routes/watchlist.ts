import { Elysia, t } from "elysia";
import { and, db, desc, eq, inArray, titles, watchlist } from "@anytoons/db";
import type { WatchlistStatus } from "@anytoons/shared";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";
import { hydrateTitleSummaries } from "./catalog";

const WatchlistStatusSchema = t.Union([
  t.Literal("WATCHING"),
  t.Literal("PLAN_TO_WATCH"),
  t.Literal("COMPLETED"),
  t.Literal("ON_HOLD"),
  t.Literal("DROPPED"),
]);

export const watchlistRoutes = new Elysia({ prefix: "/api/watchlist" })
  .get(
    "/",
    async ({ request, query, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Não autenticado." };
      }

      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (!activeProfile) {
        return { items: [] };
      }

      const statusFilter =
        query.status === "WATCHING" ||
        query.status === "PLAN_TO_WATCH" ||
        query.status === "COMPLETED" ||
        query.status === "ON_HOLD" ||
        query.status === "DROPPED"
          ? query.status
          : null;

      const entries = await db
        .select()
        .from(watchlist)
        .where(
          statusFilter
            ? and(
                eq(watchlist.profileId, activeProfile.id),
                eq(watchlist.listStatus, statusFilter)
              )
            : eq(watchlist.profileId, activeProfile.id)
        )
        .orderBy(desc(watchlist.updatedAt), desc(watchlist.createdAt));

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
      const byId = new Map(hydrated.map((item) => [item.id, item]));

      const ordered = entries
        .map((e) => {
          const item = byId.get(e.titleId);
          if (!item) return null;
          return {
            ...item,
            listStatus: e.listStatus as WatchlistStatus,
            addedAt: e.createdAt.toISOString(),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      return { items: ordered };
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
      }),
    }
  )
  .post(
    "/:titleId",
    async ({ request, params, body, set }) => {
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

      const listStatus = body?.listStatus ?? "PLAN_TO_WATCH";

      await db
        .insert(watchlist)
        .values({
          profileId: activeProfile.id,
          titleId: params.titleId,
          listStatus,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [watchlist.profileId, watchlist.titleId],
          set: {
            listStatus,
            updatedAt: new Date(),
          },
        });

      return { ok: true, inWatchlist: true, listStatus };
    },
    {
      body: t.Optional(
        t.Object({
          listStatus: t.Optional(WatchlistStatusSchema),
        })
      ),
    }
  )
  .patch(
    "/:titleId",
    async ({ request, params, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Não autenticado." };
      }

      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (!activeProfile) {
        set.status = 400;
        return { error: "Perfil não encontrado." };
      }

      await db
        .insert(watchlist)
        .values({
          profileId: activeProfile.id,
          titleId: params.titleId,
          listStatus: body.listStatus,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [watchlist.profileId, watchlist.titleId],
          set: {
            listStatus: body.listStatus,
            updatedAt: new Date(),
          },
        });

      return { ok: true, inWatchlist: true, listStatus: body.listStatus };
    },
    {
      body: t.Object({
        listStatus: WatchlistStatusSchema,
      }),
    }
  )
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

    return { ok: true, inWatchlist: false, listStatus: null };
  });
