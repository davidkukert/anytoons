import { Elysia, t } from "elysia";
import { and, db, desc, episodes, eq, seasons, titles, watchHistory } from "@anytoons/db";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

export const historyRoutes = new Elysia({ prefix: "/api/history" })
  .get("/continue-watching", async ({ request }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      return { items: [] };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      return { items: [] };
    }

    const rows = await db
      .select({
        episodeId: watchHistory.episodeId,
        titleId: titles.id,
        titleSlug: titles.slug,
        titleName: titles.title,
        titleType: titles.type,
        posterUrl: titles.posterUrl,
        thumbnailUrl: episodes.thumbnailUrl,
        bannerUrl: titles.bannerUrl,
        seasonNumber: seasons.seasonNumber,
        episodeNumber: episodes.episodeNumber,
        episodeTitle: episodes.title,
        progressSeconds: watchHistory.progressSeconds,
        durationSeconds: watchHistory.durationSeconds,
        episodeDuration: episodes.durationSeconds,
        completed: watchHistory.completed,
        lastWatchedAt: watchHistory.lastWatchedAt,
      })
      .from(watchHistory)
      .innerJoin(episodes, eq(watchHistory.episodeId, episodes.id))
      .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
      .innerJoin(titles, eq(watchHistory.titleId, titles.id))
      .where(eq(watchHistory.profileId, activeProfile.id))
      .orderBy(desc(watchHistory.lastWatchedAt))
      .limit(20);

    // Deduplicate by title so each anime/donghua appears once with its latest episode
    const seenTitles = new Set<string>();
    const items = [];
    for (const row of rows) {
      if (seenTitles.has(row.titleId)) continue;
      seenTitles.add(row.titleId);
      items.push({
        episodeId: row.episodeId,
        titleId: row.titleId,
        titleSlug: row.titleSlug,
        titleName: row.titleName,
        titleType: row.titleType,
        posterUrl: row.posterUrl,
        thumbnailUrl: row.thumbnailUrl || row.bannerUrl,
        seasonNumber: row.seasonNumber,
        episodeNumber: row.episodeNumber,
        episodeTitle: row.episodeTitle,
        progressSeconds: row.progressSeconds,
        durationSeconds: row.durationSeconds || row.episodeDuration,
        completed: row.completed,
        lastWatchedAt: row.lastWatchedAt.toISOString(),
      });
    }

    return { items };
  })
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

    const rows = await db
      .select({
        episodeId: watchHistory.episodeId,
        titleId: titles.id,
        titleSlug: titles.slug,
        titleName: titles.title,
        titleType: titles.type,
        posterUrl: titles.posterUrl,
        thumbnailUrl: episodes.thumbnailUrl,
        bannerUrl: titles.bannerUrl,
        seasonNumber: seasons.seasonNumber,
        episodeNumber: episodes.episodeNumber,
        episodeTitle: episodes.title,
        progressSeconds: watchHistory.progressSeconds,
        durationSeconds: watchHistory.durationSeconds,
        episodeDuration: episodes.durationSeconds,
        completed: watchHistory.completed,
        lastWatchedAt: watchHistory.lastWatchedAt,
      })
      .from(watchHistory)
      .innerJoin(episodes, eq(watchHistory.episodeId, episodes.id))
      .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
      .innerJoin(titles, eq(watchHistory.titleId, titles.id))
      .where(eq(watchHistory.profileId, activeProfile.id))
      .orderBy(desc(watchHistory.lastWatchedAt))
      .limit(50);

    return {
      items: rows.map((row) => ({
        episodeId: row.episodeId,
        titleId: row.titleId,
        titleSlug: row.titleSlug,
        titleName: row.titleName,
        titleType: row.titleType,
        posterUrl: row.posterUrl,
        thumbnailUrl: row.thumbnailUrl || row.bannerUrl,
        seasonNumber: row.seasonNumber,
        episodeNumber: row.episodeNumber,
        episodeTitle: row.episodeTitle,
        progressSeconds: row.progressSeconds,
        durationSeconds: row.durationSeconds || row.episodeDuration,
        completed: row.completed,
        lastWatchedAt: row.lastWatchedAt.toISOString(),
      })),
    };
  })
  .post(
    "/progress",
    async ({ request, body, set }) => {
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

      const ep = await db.query.episodes.findFirst({
        where: eq(episodes.id, body.episodeId),
      });
      if (!ep) {
        set.status = 404;
        return { error: "Episódio não encontrado." };
      }

      const duration = Math.max(1, Math.floor(body.durationSeconds || ep.durationSeconds));
      const progress = Math.max(0, Math.min(duration, Math.floor(body.progressSeconds)));
      const completed = body.completed ?? progress / duration >= 0.9;

      const [saved] = await db
        .insert(watchHistory)
        .values({
          profileId: activeProfile.id,
          titleId: ep.titleId,
          episodeId: ep.id,
          progressSeconds: progress,
          durationSeconds: duration,
          completed,
          lastWatchedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [watchHistory.profileId, watchHistory.episodeId],
          set: {
            progressSeconds: progress,
            durationSeconds: duration,
            completed,
            lastWatchedAt: new Date(),
          },
        })
        .returning();

      return { progress: saved };
    },
    {
      body: t.Object({
        episodeId: t.String(),
        progressSeconds: t.Number(),
        durationSeconds: t.Optional(t.Number()),
        completed: t.Optional(t.Boolean()),
      }),
    }
  )
  .delete("/:episodeId", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      return { ok: true };
    }

    await db
      .delete(watchHistory)
      .where(
        and(
          eq(watchHistory.profileId, activeProfile.id),
          eq(watchHistory.episodeId, params.episodeId)
        )
      );

    return { ok: true };
  });
