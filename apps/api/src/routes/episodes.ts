import { Elysia } from "elysia";
import {
  and,
  asc,
  db,
  episodeSources,
  episodeSubtitles,
  episodes,
  eq,
  seasons,
  sql,
  titles,
  watchHistory,
} from "@anytoons/db";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

export const episodeRoutes = new Elysia({ prefix: "/api/episodes" }).get(
  "/:id",
  async ({ params, request, set }) => {
    const episodeRow = await db.query.episodes.findFirst({
      where: eq(episodes.id, params.id),
    });

    if (!episodeRow) {
      set.status = 404;
      return { error: "Episódio não encontrado." };
    }

    const [titleRow, seasonRow, sources, subtitles, allTitleSeasons, allTitleEpisodes] =
      await Promise.all([
        db.query.titles.findFirst({ where: eq(titles.id, episodeRow.titleId) }),
        db.query.seasons.findFirst({ where: eq(seasons.id, episodeRow.seasonId) }),
        db
          .select()
          .from(episodeSources)
          .where(eq(episodeSources.episodeId, episodeRow.id))
          .orderBy(asc(episodeSources.createdAt)),
        db
          .select()
          .from(episodeSubtitles)
          .where(eq(episodeSubtitles.episodeId, episodeRow.id))
          .orderBy(asc(episodeSubtitles.label)),
        db
          .select()
          .from(seasons)
          .where(eq(seasons.titleId, episodeRow.titleId))
          .orderBy(asc(seasons.seasonNumber)),
        db
          .select()
          .from(episodes)
          .where(eq(episodes.titleId, episodeRow.titleId))
          .orderBy(asc(episodes.episodeNumber)),
      ]);

    if (!titleRow || !seasonRow) {
      set.status = 404;
      return { error: "Dados do título não encontrados." };
    }

    // Increment view counts asynchronously
    db.update(episodes)
      .set({ viewsCount: sql`${episodes.viewsCount} + 1` })
      .where(eq(episodes.id, episodeRow.id))
      .catch(() => {});
    db.update(titles)
      .set({ viewsCount: sql`${titles.viewsCount} + 1` })
      .where(eq(titles.id, titleRow.id))
      .catch(() => {});

    // Order all episodes across seasons to find exact prev/next episode
    const seasonOrder = new Map<string, number>();
    for (const s of allTitleSeasons) {
      seasonOrder.set(s.id, s.seasonNumber);
    }

    const orderedEpisodes = [...allTitleEpisodes].sort((a, b) => {
      const sa = seasonOrder.get(a.seasonId) ?? 0;
      const sb = seasonOrder.get(b.seasonId) ?? 0;
      if (sa !== sb) return sa - sb;
      return a.episodeNumber - b.episodeNumber;
    });

    const currentIndex = orderedEpisodes.findIndex((e) => e.id === episodeRow.id);
    const previousEpisodeId =
      currentIndex > 0 ? orderedEpisodes[currentIndex - 1].id : null;
    const nextEpisodeId =
      currentIndex >= 0 && currentIndex < orderedEpisodes.length - 1
        ? orderedEpisodes[currentIndex + 1].id
        : null;

    let watchProgress: {
      progressSeconds: number;
      durationSeconds: number;
      completed: boolean;
    } | null = null;

    const authCtx = await getOptionalAuth(request);
    if (authCtx) {
      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (activeProfile) {
        const historyRow = await db.query.watchHistory.findFirst({
          where: and(
            eq(watchHistory.profileId, activeProfile.id),
            eq(watchHistory.episodeId, episodeRow.id)
          ),
        });
        if (historyRow) {
          watchProgress = {
            progressSeconds: historyRow.progressSeconds,
            durationSeconds: historyRow.durationSeconds,
            completed: historyRow.completed,
          };
        }
      }
    }

    const seasonEpisodes = allTitleEpisodes
      .filter((e) => e.seasonId === seasonRow.id)
      .sort((a, b) => a.episodeNumber - b.episodeNumber);

    return {
      episode: {
        id: episodeRow.id,
        titleId: episodeRow.titleId,
        seasonId: episodeRow.seasonId,
        episodeNumber: episodeRow.episodeNumber,
        title: episodeRow.title,
        synopsis: episodeRow.synopsis,
        thumbnailUrl: episodeRow.thumbnailUrl,
        durationSeconds: episodeRow.durationSeconds,
        introStartSeconds: episodeRow.introStartSeconds,
        introEndSeconds: episodeRow.introEndSeconds,
        airDate: episodeRow.airDate,
        viewsCount: episodeRow.viewsCount + 1,
        seasonNumber: seasonRow.seasonNumber,
        seasonName: seasonRow.name,
        sources,
        subtitles,
      },
      title: {
        id: titleRow.id,
        slug: titleRow.slug,
        title: titleRow.title,
        type: titleRow.type,
        posterUrl: titleRow.posterUrl,
        bannerUrl: titleRow.bannerUrl,
      },
      seasonEpisodes,
      previousEpisodeId,
      nextEpisodeId,
      watchProgress,
    };
  }
);
