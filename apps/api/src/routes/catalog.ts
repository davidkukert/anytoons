import { Elysia, t } from "elysia";
import {
  and,
  asc,
  db,
  desc,
  episodes,
  eq,
  genres,
  ilike,
  inArray,
  ne,
  or,
  seasons,
  sql,
  titleGenres,
  titleRatings,
  titles,
  watchHistory,
  watchlist,
} from "@anytoons/db";
import {
  KIDS_ALLOWED_AGE_RATINGS,
  type GenreDTO,
  type TitleSummaryDTO,
} from "@anytoons/shared";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

export async function hydrateTitleSummaries(
  titleRows: (typeof titles.$inferSelect)[]
): Promise<TitleSummaryDTO[]> {
  if (titleRows.length === 0) return [];

  const titleIds = titleRows.map((row) => row.id);

  const [genreLinks, epStats] = await Promise.all([
    db
      .select({
        titleId: titleGenres.titleId,
        id: genres.id,
        slug: genres.slug,
        name: genres.name,
        description: genres.description,
      })
      .from(titleGenres)
      .innerJoin(genres, eq(titleGenres.genreId, genres.id))
      .where(inArray(titleGenres.titleId, titleIds)),
    db
      .select({
        titleId: episodes.titleId,
        count: sql<number>`count(*)::int`,
        firstEpisodeId: sql<string | null>`(array_agg(${episodes.id} ORDER BY ${episodes.createdAt} ASC))[1]`,
      })
      .from(episodes)
      .where(inArray(episodes.titleId, titleIds))
      .groupBy(episodes.titleId),
  ]);

  const genresByTitle = new Map<string, GenreDTO[]>();
  for (const link of genreLinks) {
    const list = genresByTitle.get(link.titleId) ?? [];
    list.push({
      id: link.id,
      slug: link.slug,
      name: link.name,
      description: link.description,
    });
    genresByTitle.set(link.titleId, list);
  }

  const epStatsByTitle = new Map<string, { count: number; firstEpisodeId: string | null }>();
  for (const st of epStats) {
    epStatsByTitle.set(st.titleId, {
      count: st.count,
      firstEpisodeId: st.firstEpisodeId,
    });
  }

  return titleRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    originalTitle: row.originalTitle,
    type: row.type,
    status: row.status,
    synopsis: row.synopsis,
    posterUrl: row.posterUrl,
    bannerUrl: row.bannerUrl,
    releaseYear: row.releaseYear,
    studio: row.studio,
    country: row.country,
    ageRating: row.ageRating,
    featured: row.featured,
    averageRating: Number(row.averageRating.toFixed(2)),
    ratingsCount: row.ratingsCount,
    viewsCount: row.viewsCount,
    genres: genresByTitle.get(row.id) ?? [],
    episodesCount: epStatsByTitle.get(row.id)?.count ?? 0,
    firstEpisodeId: epStatsByTitle.get(row.id)?.firstEpisodeId ?? null,
  }));
}

export const catalogRoutes = new Elysia({ prefix: "/api/catalog" })
  .get("/genres", async () => {
    const rows = await db.select().from(genres).orderBy(asc(genres.name));
    return { genres: rows };
  })
  .get("/home", async ({ request }) => {
    const authCtx = await getOptionalAuth(request);
    const activeProfile = authCtx
      ? await resolveProfile(request, authCtx.user.id)
      : null;

    const kidsFilter = activeProfile?.isKids
      ? inArray(titles.ageRating, [...KIDS_ALLOWED_AGE_RATINGS])
      : undefined;

    const withKids = (...conds: (ReturnType<typeof eq> | ReturnType<typeof inArray> | undefined)[]) => {
      const valid = conds.filter(Boolean) as NonNullable<(typeof conds)[number]>[];
      return valid.length > 0 ? and(...valid) : undefined;
    };

    const [
      featuredRows,
      animeRows,
      donghuaRows,
      recentRows,
      topRatedRows,
      genreRows,
    ] = await Promise.all([
      db
        .select()
        .from(titles)
        .where(withKids(eq(titles.featured, true), kidsFilter))
        .orderBy(asc(titles.featuredOrder), desc(titles.viewsCount))
        .limit(6),
      db
        .select()
        .from(titles)
        .where(withKids(eq(titles.type, "ANIME"), kidsFilter))
        .orderBy(desc(titles.viewsCount))
        .limit(12),
      db
        .select()
        .from(titles)
        .where(withKids(eq(titles.type, "DONGHUA"), kidsFilter))
        .orderBy(desc(titles.viewsCount))
        .limit(12),
      db
        .select()
        .from(titles)
        .where(kidsFilter)
        .orderBy(desc(titles.updatedAt))
        .limit(12),
      db
        .select()
        .from(titles)
        .where(kidsFilter)
        .orderBy(desc(titles.averageRating), desc(titles.ratingsCount))
        .limit(12),
      db.select().from(genres).orderBy(asc(genres.name)),
    ]);

    // Compute personalized recommendations for active profile based on genres from history + watchlist
    let recommended: TitleSummaryDTO[] = [];
    if (activeProfile) {
      const [histTitles, wlTitles] = await Promise.all([
        db
          .select({ titleId: watchHistory.titleId })
          .from(watchHistory)
          .where(eq(watchHistory.profileId, activeProfile.id))
          .limit(20),
        db
          .select({ titleId: watchlist.titleId })
          .from(watchlist)
          .where(eq(watchlist.profileId, activeProfile.id))
          .limit(20),
      ]);

      const seedTitleIds = [
        ...new Set([
          ...histTitles.map((h) => h.titleId),
          ...wlTitles.map((w) => w.titleId),
        ]),
      ];

      if (seedTitleIds.length > 0) {
        const seedGenres = await db
          .select({ genreId: titleGenres.genreId })
          .from(titleGenres)
          .where(inArray(titleGenres.titleId, seedTitleIds));

        const genreWeights = new Map<string, number>();
        for (const sg of seedGenres) {
          genreWeights.set(sg.genreId, (genreWeights.get(sg.genreId) ?? 0) + 1);
        }

        const topGenreIds = [...genreWeights.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([id]) => id);

        if (topGenreIds.length > 0) {
          const candidateLinks = await db
            .select({
              titleId: titleGenres.titleId,
              genreId: titleGenres.genreId,
            })
            .from(titleGenres)
            .where(inArray(titleGenres.genreId, topGenreIds));

          const scoreByTitle = new Map<string, number>();
          const seenSet = new Set(seedTitleIds);
          for (const link of candidateLinks) {
            if (seenSet.has(link.titleId)) continue;
            const w = genreWeights.get(link.genreId) ?? 1;
            scoreByTitle.set(link.titleId, (scoreByTitle.get(link.titleId) ?? 0) + w);
          }

          const rankedIds = [...scoreByTitle.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12)
            .map(([id]) => id);

          if (rankedIds.length > 0) {
            const recRows = await db
              .select()
              .from(titles)
              .where(withKids(inArray(titles.id, rankedIds), kidsFilter));

            const hydratedRec = await hydrateTitleSummaries(recRows);
            const recMap = new Map(hydratedRec.map((t) => [t.id, t]));
            recommended = rankedIds
              .map((id) => recMap.get(id))
              .filter((t): t is TitleSummaryDTO => Boolean(t));
          }
        }
      }
    }

    const [featured, trendingAnimes, trendingDonghuas, recentlyUpdated, topRated] =
      await Promise.all([
        hydrateTitleSummaries(featuredRows),
        hydrateTitleSummaries(animeRows),
        hydrateTitleSummaries(donghuaRows),
        hydrateTitleSummaries(recentRows),
        hydrateTitleSummaries(topRatedRows),
      ]);

    return {
      featured,
      trendingAnimes,
      trendingDonghuas,
      recentlyUpdated,
      topRated,
      recommended,
      kidsModeActive: Boolean(activeProfile?.isKids),
      genres: genreRows,
    };
  })
  .get(
    "/titles",
    async ({ query, request }) => {
      const authCtx = await getOptionalAuth(request);
      const activeProfile = authCtx
        ? await resolveProfile(request, authCtx.user.id)
        : null;

      const page = Math.max(1, Number(query.page ?? 1));
      const pageSize = Math.min(48, Math.max(1, Number(query.pageSize ?? 20)));
      const offset = (page - 1) * pageSize;

      const conditions = [];

      if (activeProfile?.isKids) {
        conditions.push(inArray(titles.ageRating, [...KIDS_ALLOWED_AGE_RATINGS]));
      }

      if (query.type === "ANIME" || query.type === "DONGHUA") {
        conditions.push(eq(titles.type, query.type));
      }

      if (
        query.status === "ONGOING" ||
        query.status === "COMPLETED" ||
        query.status === "UPCOMING" ||
        query.status === "HIATUS"
      ) {
        conditions.push(eq(titles.status, query.status));
      }

      if (query.year && !Number.isNaN(Number(query.year))) {
        conditions.push(eq(titles.releaseYear, Number(query.year)));
      }

      if (query.q && query.q.trim().length > 0) {
        const pattern = `%${query.q.trim()}%`;
        conditions.push(
          or(
            ilike(titles.title, pattern),
            ilike(titles.originalTitle, pattern),
            ilike(titles.studio, pattern),
            ilike(titles.synopsis, pattern)
          )
        );
      }

      if (query.genre && query.genre.trim().length > 0) {
        const genreRow = await db.query.genres.findFirst({
          where: eq(genres.slug, query.genre.trim()),
        });
        if (!genreRow) {
          return {
            items: [],
            total: 0,
            page,
            pageSize,
            totalPages: 0,
          };
        }
        const linked = await db
          .select({ titleId: titleGenres.titleId })
          .from(titleGenres)
          .where(eq(titleGenres.genreId, genreRow.id));

        if (linked.length === 0) {
          return {
            items: [],
            total: 0,
            page,
            pageSize,
            totalPages: 0,
          };
        }
        conditions.push(
          inArray(
            titles.id,
            linked.map((l) => l.titleId)
          )
        );
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const orderByClause = (() => {
        switch (query.sort) {
          case "rating":
            return [desc(titles.averageRating), desc(titles.ratingsCount)];
          case "newest":
            return [desc(titles.releaseYear), desc(titles.createdAt)];
          case "title":
            return [asc(titles.title)];
          case "popular":
          default:
            return [desc(titles.viewsCount), desc(titles.averageRating)];
        }
      })();

      const [rows, countResult] = await Promise.all([
        db
          .select()
          .from(titles)
          .where(whereClause)
          .orderBy(...orderByClause)
          .limit(pageSize)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(titles)
          .where(whereClause),
      ]);

      const total = countResult[0]?.count ?? 0;
      const items = await hydrateTitleSummaries(rows);

      return {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        type: t.Optional(t.String()),
        genre: t.Optional(t.String()),
        status: t.Optional(t.String()),
        year: t.Optional(t.String()),
        sort: t.Optional(t.String()),
        page: t.Optional(t.String()),
        pageSize: t.Optional(t.String()),
      }),
    }
  )
  .get("/titles/:slug", async ({ params, request, set }) => {
    const titleRow = await db.query.titles.findFirst({
      where: eq(titles.slug, params.slug),
    });

    if (!titleRow) {
      set.status = 404;
      return { error: "Título não encontrado." };
    }

    const [summaryList, seasonRows, episodeRows] = await Promise.all([
      hydrateTitleSummaries([titleRow]),
      db
        .select()
        .from(seasons)
        .where(eq(seasons.titleId, titleRow.id))
        .orderBy(asc(seasons.seasonNumber)),
      db
        .select()
        .from(episodes)
        .where(eq(episodes.titleId, titleRow.id))
        .orderBy(asc(episodes.episodeNumber)),
    ]);

    const summary = summaryList[0];

    let inWatchlist = false;
    let watchlistStatus:
      | "WATCHING"
      | "PLAN_TO_WATCH"
      | "COMPLETED"
      | "ON_HOLD"
      | "DROPPED"
      | null = null;
    let userRating: { score: number; review: string | null } | null = null;
    const progressByEpisode = new Map<
      string,
      { progressSeconds: number; completed: boolean; lastWatchedAt: Date; durationSeconds: number }
    >();

    const authCtx = await getOptionalAuth(request);
    if (authCtx) {
      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (activeProfile) {
        const [wlRow, ratingRow, historyRows] = await Promise.all([
          db.query.watchlist.findFirst({
            where: and(
              eq(watchlist.profileId, activeProfile.id),
              eq(watchlist.titleId, titleRow.id)
            ),
          }),
          db.query.titleRatings.findFirst({
            where: and(
              eq(titleRatings.profileId, activeProfile.id),
              eq(titleRatings.titleId, titleRow.id)
            ),
          }),
          db
            .select()
            .from(watchHistory)
            .where(
              and(
                eq(watchHistory.profileId, activeProfile.id),
                eq(watchHistory.titleId, titleRow.id)
              )
            )
            .orderBy(desc(watchHistory.lastWatchedAt)),
        ]);

        inWatchlist = Boolean(wlRow);
        watchlistStatus = wlRow?.listStatus ?? null;
        if (ratingRow) {
          userRating = { score: ratingRow.score, review: ratingRow.review };
        }
        for (const h of historyRows) {
          progressByEpisode.set(h.episodeId, {
            progressSeconds: h.progressSeconds,
            completed: h.completed,
            lastWatchedAt: h.lastWatchedAt,
            durationSeconds: h.durationSeconds,
          });
        }
      }
    }

    const seasonNumberMap = new Map<string, number>();
    for (const s of seasonRows) {
      seasonNumberMap.set(s.id, s.seasonNumber);
    }

    let resumeEpisode: {
      episodeId: string;
      seasonNumber: number;
      episodeNumber: number;
      progressSeconds: number;
      durationSeconds: number;
    } | null = null;

    if (progressByEpisode.size > 0) {
      const sortedHistory = [...progressByEpisode.entries()].sort(
        (a, b) => b[1].lastWatchedAt.getTime() - a[1].lastWatchedAt.getTime()
      );
      const latest = sortedHistory[0];
      const ep = episodeRows.find((e) => e.id === latest[0]);
      if (ep) {
        resumeEpisode = {
          episodeId: ep.id,
          seasonNumber: seasonNumberMap.get(ep.seasonId) ?? 1,
          episodeNumber: ep.episodeNumber,
          progressSeconds: latest[1].progressSeconds,
          durationSeconds: latest[1].durationSeconds || ep.durationSeconds,
        };
      }
    }

    const seasonsWithEpisodes = seasonRows.map((s) => ({
      id: s.id,
      titleId: s.titleId,
      seasonNumber: s.seasonNumber,
      name: s.name,
      synopsis: s.synopsis,
      posterUrl: s.posterUrl,
      releaseYear: s.releaseYear,
      episodes: episodeRows
        .filter((e) => e.seasonId === s.id)
        .map((e) => {
          const prog = progressByEpisode.get(e.id);
          return {
            id: e.id,
            titleId: e.titleId,
            seasonId: e.seasonId,
            episodeNumber: e.episodeNumber,
            title: e.title,
            synopsis: e.synopsis,
            thumbnailUrl: e.thumbnailUrl,
            durationSeconds: e.durationSeconds,
            introStartSeconds: e.introStartSeconds,
            introEndSeconds: e.introEndSeconds,
            airDate: e.airDate,
            viewsCount: e.viewsCount,
            progressSeconds: prog?.progressSeconds ?? 0,
            completed: prog?.completed ?? false,
          };
        }),
    }));

    return {
      ...summary,
      trailerUrl: titleRow.trailerUrl,
      seasons: seasonsWithEpisodes,
      inWatchlist,
      watchlistStatus,
      userRating,
      resumeEpisode,
    };
  })
  .get("/titles/:slug/related", async ({ params, request, set }) => {
    const titleRow = await db.query.titles.findFirst({
      where: eq(titles.slug, params.slug),
    });

    if (!titleRow) {
      set.status = 404;
      return { error: "Título não encontrado." };
    }

    const authCtx = await getOptionalAuth(request);
    const activeProfile = authCtx
      ? await resolveProfile(request, authCtx.user.id)
      : null;

    const currentGenres = await db
      .select({ genreId: titleGenres.genreId })
      .from(titleGenres)
      .where(eq(titleGenres.titleId, titleRow.id));

    const genreIds = currentGenres.map((g) => g.genreId);

    const conditions = [ne(titles.id, titleRow.id)];
    if (activeProfile?.isKids) {
      conditions.push(inArray(titles.ageRating, [...KIDS_ALLOWED_AGE_RATINGS]));
    }

    const candidates = await db
      .select()
      .from(titles)
      .where(and(...conditions))
      .orderBy(desc(titles.averageRating), desc(titles.viewsCount))
      .limit(40);

    if (candidates.length === 0) {
      return { items: [] };
    }

    const candidateLinks =
      genreIds.length > 0
        ? await db
            .select({
              titleId: titleGenres.titleId,
              genreId: titleGenres.genreId,
            })
            .from(titleGenres)
            .where(
              and(
                inArray(
                  titleGenres.titleId,
                  candidates.map((c) => c.id)
                ),
                inArray(titleGenres.genreId, genreIds)
              )
            )
        : [];

    const sharedCount = new Map<string, number>();
    for (const link of candidateLinks) {
      sharedCount.set(link.titleId, (sharedCount.get(link.titleId) ?? 0) + 1);
    }

    const ranked = [...candidates]
      .sort((a, b) => {
        const scoreA =
          (sharedCount.get(a.id) ?? 0) * 3 +
          (a.type === titleRow.type ? 2 : 0) +
          a.averageRating * 0.4;
        const scoreB =
          (sharedCount.get(b.id) ?? 0) * 3 +
          (b.type === titleRow.type ? 2 : 0) +
          b.averageRating * 0.4;
        return scoreB - scoreA;
      })
      .slice(0, 8);

    const items = await hydrateTitleSummaries(ranked);
    return { items };
  });
