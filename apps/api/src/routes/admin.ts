import { Elysia, t } from "elysia";
import {
  asc,
  db,
  desc,
  episodeComments,
  episodeSources,
  episodeSubtitles,
  episodes,
  eq,
  genres,
  inArray,
  mediaJobs,
  notifications,
  scheduleEntries,
  seasons,
  sql,
  titleGenres,
  titles,
  user,
  watchlist,
} from "@anytoons/db";
import { slugify } from "@anytoons/shared";
import {
  fetchAniListMediaById,
  mapAniListGenre,
  searchAniListMedia,
} from "../lib/anilist";
import { createPresignedUploadUrl, getStorageStatus } from "../lib/storage";
import { getOptionalAuth } from "../middleware/auth";
import { hydrateTitleSummaries } from "./catalog";

async function ensureAdmin(request: Request, set: { status?: number | string }) {
  const authCtx = await getOptionalAuth(request);
  if (!authCtx) {
    set.status = 401;
    return { error: "Não autenticado." };
  }
  if (authCtx.user.role !== "admin") {
    set.status = 403;
    return { error: "Acesso restrito a administradores." };
  }
  return null;
}

export const adminRoutes = new Elysia({ prefix: "/api/admin" })
  .get("/stats", async ({ request, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const [titleAgg, animeAgg, donghuaAgg, epAgg, userAgg, commentAgg, pendingJobsAgg] =
      await Promise.all([
        db
          .select({
            count: sql<number>`count(*)::int`,
            views: sql<number>`coalesce(sum(${titles.viewsCount}), 0)::int`,
          })
          .from(titles),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(titles)
          .where(eq(titles.type, "ANIME")),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(titles)
          .where(eq(titles.type, "DONGHUA")),
        db.select({ count: sql<number>`count(*)::int` }).from(episodes),
        db.select({ count: sql<number>`count(*)::int` }).from(user),
        db.select({ count: sql<number>`count(*)::int` }).from(episodeComments),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(mediaJobs)
          .where(inArray(mediaJobs.status, ["PENDING", "PROCESSING"])),
      ]);

    return {
      titlesCount: titleAgg[0]?.count ?? 0,
      animesCount: animeAgg[0]?.count ?? 0,
      donghuasCount: donghuaAgg[0]?.count ?? 0,
      episodesCount: epAgg[0]?.count ?? 0,
      usersCount: userAgg[0]?.count ?? 0,
      commentsCount: commentAgg[0]?.count ?? 0,
      totalViews: titleAgg[0]?.views ?? 0,
      pendingJobsCount: pendingJobsAgg[0]?.count ?? 0,
    };
  })
  .get("/titles", async ({ request, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const rows = await db.select().from(titles).orderBy(desc(titles.createdAt));
    const hydrated = await hydrateTitleSummaries(rows);
    return { titles: hydrated };
  })
  .get("/titles/:id", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const titleRow = await db.query.titles.findFirst({
      where: eq(titles.id, params.id),
    });
    if (!titleRow) {
      set.status = 404;
      return { error: "Título não encontrado." };
    }

    const [summaryList, seasonRows, episodeRows, allSources, allSubtitles, titleJobs] =
      await Promise.all([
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
        db.select().from(episodeSources),
        db.select().from(episodeSubtitles),
        db
          .select()
          .from(mediaJobs)
          .orderBy(desc(mediaJobs.createdAt)),
      ]);

    const sourcesByEp = new Map<string, (typeof episodeSources.$inferSelect)[]>();
    for (const src of allSources) {
      const list = sourcesByEp.get(src.episodeId) ?? [];
      list.push(src);
      sourcesByEp.set(src.episodeId, list);
    }

    const subsByEp = new Map<string, (typeof episodeSubtitles.$inferSelect)[]>();
    for (const sub of allSubtitles) {
      const list = subsByEp.get(sub.episodeId) ?? [];
      list.push(sub);
      subsByEp.set(sub.episodeId, list);
    }

    const latestJobByEp = new Map<string, typeof mediaJobs.$inferSelect>();
    for (const job of titleJobs) {
      if (!latestJobByEp.has(job.episodeId)) {
        latestJobByEp.set(job.episodeId, job);
      }
    }

    return {
      title: {
        ...summaryList[0],
        trailerUrl: titleRow.trailerUrl,
        featuredOrder: titleRow.featuredOrder,
        seasons: seasonRows.map((s) => ({
          ...s,
          episodes: episodeRows
            .filter((e) => e.seasonId === s.id)
            .map((e) => ({
              ...e,
              sources: sourcesByEp.get(e.id) ?? [],
              subtitles: subsByEp.get(e.id) ?? [],
              latestJob: latestJobByEp.get(e.id) ?? null,
            })),
        })),
      },
    };
  })
  .post(
    "/titles",
    async ({ request, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const baseSlug = body.slug?.trim() ? slugify(body.slug) : slugify(body.title);
      const uniqueSlug = baseSlug || `title-${Date.now()}`;

      const [created] = await db
        .insert(titles)
        .values({
          slug: uniqueSlug,
          title: body.title.trim(),
          originalTitle: body.originalTitle?.trim() || null,
          type: body.type,
          status: body.status ?? "ONGOING",
          synopsis: body.synopsis.trim(),
          posterUrl: body.posterUrl.trim(),
          bannerUrl: body.bannerUrl.trim(),
          trailerUrl: body.trailerUrl?.trim() || null,
          releaseYear: body.releaseYear,
          studio: body.studio?.trim() || null,
          country: body.country ?? (body.type === "DONGHUA" ? "CN" : "JP"),
          ageRating: body.ageRating ?? "14",
          featured: body.featured ?? false,
          featuredOrder: body.featuredOrder ?? 0,
        })
        .returning();

      if (body.genreIds && body.genreIds.length > 0) {
        await db
          .insert(titleGenres)
          .values(body.genreIds.map((genreId) => ({ titleId: created.id, genreId })))
          .onConflictDoNothing();
      }

      set.status = 201;
      return { title: created };
    },
    {
      body: t.Object({
        title: t.String({ minLength: 1 }),
        slug: t.Optional(t.String()),
        originalTitle: t.Optional(t.String()),
        type: t.Union([t.Literal("ANIME"), t.Literal("DONGHUA")]),
        status: t.Optional(
          t.Union([
            t.Literal("ONGOING"),
            t.Literal("COMPLETED"),
            t.Literal("UPCOMING"),
            t.Literal("HIATUS"),
          ])
        ),
        synopsis: t.String({ minLength: 1 }),
        posterUrl: t.String({ minLength: 1 }),
        bannerUrl: t.String({ minLength: 1 }),
        trailerUrl: t.Optional(t.String()),
        releaseYear: t.Number(),
        studio: t.Optional(t.String()),
        country: t.Optional(t.String()),
        ageRating: t.Optional(t.String()),
        featured: t.Optional(t.Boolean()),
        featuredOrder: t.Optional(t.Number()),
        genreIds: t.Optional(t.Array(t.String())),
      }),
    }
  )
  .patch(
    "/titles/:id",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const [updated] = await db
        .update(titles)
        .set({
          ...(body.title !== undefined ? { title: body.title.trim() } : {}),
          ...(body.originalTitle !== undefined
            ? { originalTitle: body.originalTitle || null }
            : {}),
          ...(body.type !== undefined ? { type: body.type } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.synopsis !== undefined ? { synopsis: body.synopsis.trim() } : {}),
          ...(body.posterUrl !== undefined ? { posterUrl: body.posterUrl.trim() } : {}),
          ...(body.bannerUrl !== undefined ? { bannerUrl: body.bannerUrl.trim() } : {}),
          ...(body.trailerUrl !== undefined ? { trailerUrl: body.trailerUrl || null } : {}),
          ...(body.releaseYear !== undefined ? { releaseYear: body.releaseYear } : {}),
          ...(body.studio !== undefined ? { studio: body.studio || null } : {}),
          ...(body.country !== undefined ? { country: body.country } : {}),
          ...(body.ageRating !== undefined ? { ageRating: body.ageRating } : {}),
          ...(body.featured !== undefined ? { featured: body.featured } : {}),
          ...(body.featuredOrder !== undefined
            ? { featuredOrder: body.featuredOrder }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(titles.id, params.id))
        .returning();

      if (!updated) {
        set.status = 404;
        return { error: "Título não encontrado." };
      }

      if (body.genreIds) {
        await db.delete(titleGenres).where(eq(titleGenres.titleId, params.id));
        if (body.genreIds.length > 0) {
          await db
            .insert(titleGenres)
            .values(body.genreIds.map((genreId) => ({ titleId: params.id, genreId })))
            .onConflictDoNothing();
        }
      }

      return { title: updated };
    },
    {
      body: t.Object({
        title: t.Optional(t.String()),
        originalTitle: t.Optional(t.String()),
        type: t.Optional(t.Union([t.Literal("ANIME"), t.Literal("DONGHUA")])),
        status: t.Optional(
          t.Union([
            t.Literal("ONGOING"),
            t.Literal("COMPLETED"),
            t.Literal("UPCOMING"),
            t.Literal("HIATUS"),
          ])
        ),
        synopsis: t.Optional(t.String()),
        posterUrl: t.Optional(t.String()),
        bannerUrl: t.Optional(t.String()),
        trailerUrl: t.Optional(t.String()),
        releaseYear: t.Optional(t.Number()),
        studio: t.Optional(t.String()),
        country: t.Optional(t.String()),
        ageRating: t.Optional(t.String()),
        featured: t.Optional(t.Boolean()),
        featuredOrder: t.Optional(t.Number()),
        genreIds: t.Optional(t.Array(t.String())),
      }),
    }
  )
  .delete("/titles/:id", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const [deleted] = await db.delete(titles).where(eq(titles.id, params.id)).returning();
    if (!deleted) {
      set.status = 404;
      return { error: "Título não encontrado." };
    }
    return { ok: true };
  })
  .post(
    "/titles/:titleId/seasons",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const [created] = await db
        .insert(seasons)
        .values({
          titleId: params.titleId,
          seasonNumber: body.seasonNumber,
          name: body.name.trim(),
          synopsis: body.synopsis?.trim() || null,
          releaseYear: body.releaseYear ?? null,
        })
        .returning();

      set.status = 201;
      return { season: created };
    },
    {
      body: t.Object({
        seasonNumber: t.Number({ minimum: 1 }),
        name: t.String({ minLength: 1 }),
        synopsis: t.Optional(t.String()),
        releaseYear: t.Optional(t.Number()),
      }),
    }
  )
  .delete("/seasons/:seasonId", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(seasons).where(eq(seasons.id, params.seasonId));
    return { ok: true };
  })
  .post(
    "/seasons/:seasonId/episodes",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const seasonRow = await db.query.seasons.findFirst({
        where: eq(seasons.id, params.seasonId),
      });
      if (!seasonRow) {
        set.status = 404;
        return { error: "Temporada não encontrada." };
      }

      const [createdEp] = await db
        .insert(episodes)
        .values({
          titleId: seasonRow.titleId,
          seasonId: seasonRow.id,
          episodeNumber: body.episodeNumber,
          title: body.title.trim(),
          synopsis: body.synopsis?.trim() || null,
          thumbnailUrl: body.thumbnailUrl?.trim() || null,
          durationSeconds: body.durationSeconds ?? 1440,
          introStartSeconds: body.introStartSeconds ?? null,
          introEndSeconds: body.introEndSeconds ?? null,
          airDate: body.airDate || null,
        })
        .returning();

      if (body.videoUrl?.trim()) {
        await db.insert(episodeSources).values({
          episodeId: createdEp.id,
          label: body.sourceLabel?.trim() || "Fonte Principal",
          quality: body.quality || "Auto",
          format: body.videoFormat ?? (body.videoUrl.includes(".m3u8") ? "HLS" : "MP4"),
          audioType: body.audioType ?? "SUB",
          url: body.videoUrl.trim(),
          storageKey: body.storageKey || null,
          isDefault: true,
        });
      }

      if (body.subtitleUrl?.trim()) {
        const subUrl = body.subtitleUrl.trim();
        const inferredFormat =
          body.subtitleFormat ??
          (subUrl.toLowerCase().endsWith(".ass") || subUrl.toLowerCase().endsWith(".ssa")
            ? "ASS"
            : "VTT");
        await db.insert(episodeSubtitles).values({
          episodeId: createdEp.id,
          languageCode: body.subtitleLanguage || "pt-BR",
          label:
            body.subtitleLabel ||
            (inferredFormat === "ASS"
              ? "Português (Fansub ASS)"
              : "Português (Brasil)"),
          format: inferredFormat,
          url: subUrl,
          isDefault: true,
        });
      }

      let queuedJob = null;
      if (body.rawStorageKey?.trim()) {
        const [job] = await db
          .insert(mediaJobs)
          .values({
            episodeId: createdEp.id,
            rawStorageKey: body.rawStorageKey.trim(),
            sourceLabel: body.sourceLabel?.trim() || "HLS Adaptativo (Transcodificado)",
            audioType: body.audioType ?? "SUB",
            status: "PENDING",
            progressPercent: 0,
            currentStep: "Na fila aguardando worker FFmpeg",
          })
          .returning();
        queuedJob = job;
      }

      await db
        .update(titles)
        .set({ updatedAt: new Date() })
        .where(eq(titles.id, seasonRow.titleId));

      // Notify all profiles that have this title in their watchlist
      const [parentTitle, watchers] = await Promise.all([
        db.query.titles.findFirst({ where: eq(titles.id, seasonRow.titleId) }),
        db
          .select({ profileId: watchlist.profileId })
          .from(watchlist)
          .where(eq(watchlist.titleId, seasonRow.titleId)),
      ]);

      if (parentTitle && watchers.length > 0) {
        await db
          .insert(notifications)
          .values(
            watchers.map((w) => ({
              profileId: w.profileId,
              type: "NEW_EPISODE" as const,
              title: `Novo episódio de ${parentTitle.title}!`,
              body: `T${seasonRow.seasonNumber} Ep ${createdEp.episodeNumber}: ${createdEp.title}`,
              actionUrl: `/watch/${createdEp.id}`,
            }))
          )
          .catch(() => {});
      }

      set.status = 201;
      return { episode: createdEp, job: queuedJob };
    },
    {
      body: t.Object({
        episodeNumber: t.Number({ minimum: 1 }),
        title: t.String({ minLength: 1 }),
        synopsis: t.Optional(t.String()),
        thumbnailUrl: t.Optional(t.String()),
        durationSeconds: t.Optional(t.Number()),
        introStartSeconds: t.Optional(t.Number()),
        introEndSeconds: t.Optional(t.Number()),
        airDate: t.Optional(t.String()),
        videoUrl: t.Optional(t.String()),
        sourceLabel: t.Optional(t.String()),
        quality: t.Optional(t.String()),
        videoFormat: t.Optional(t.Union([t.Literal("HLS"), t.Literal("MP4")])),
        audioType: t.Optional(
          t.Union([t.Literal("SUB"), t.Literal("DUB"), t.Literal("RAW")])
        ),
        storageKey: t.Optional(t.String()),
        rawStorageKey: t.Optional(t.String()),
        subtitleUrl: t.Optional(t.String()),
        subtitleFormat: t.Optional(t.Union([t.Literal("VTT"), t.Literal("ASS")])),
        subtitleLanguage: t.Optional(t.String()),
        subtitleLabel: t.Optional(t.String()),
      }),
    }
  )
  .delete("/episodes/:episodeId", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(episodes).where(eq(episodes.id, params.episodeId));
    return { ok: true };
  })
  .post(
    "/episodes/:episodeId/sources",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const [created] = await db
        .insert(episodeSources)
        .values({
          episodeId: params.episodeId,
          label: body.label.trim(),
          quality: body.quality || "Auto",
          format: body.format,
          audioType: body.audioType,
          url: body.url.trim(),
          storageKey: body.storageKey || null,
          isDefault: body.isDefault ?? false,
        })
        .returning();

      set.status = 201;
      return { source: created };
    },
    {
      body: t.Object({
        label: t.String({ minLength: 1 }),
        quality: t.Optional(t.String()),
        format: t.Union([t.Literal("HLS"), t.Literal("MP4")]),
        audioType: t.Union([t.Literal("SUB"), t.Literal("DUB"), t.Literal("RAW")]),
        url: t.String({ minLength: 1 }),
        storageKey: t.Optional(t.String()),
        isDefault: t.Optional(t.Boolean()),
      }),
    }
  )
  .delete("/sources/:sourceId", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(episodeSources).where(eq(episodeSources.id, params.sourceId));
    return { ok: true };
  })
  .post(
    "/episodes/:episodeId/subtitles",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const subUrl = body.url.trim();
      const format =
        body.format ??
        (subUrl.toLowerCase().endsWith(".ass") || subUrl.toLowerCase().endsWith(".ssa")
          ? "ASS"
          : "VTT");
      const [created] = await db
        .insert(episodeSubtitles)
        .values({
          episodeId: params.episodeId,
          languageCode: body.languageCode.trim(),
          label: body.label.trim(),
          format,
          url: subUrl,
          storageKey: body.storageKey || null,
          isDefault: body.isDefault ?? false,
        })
        .returning();

      set.status = 201;
      return { subtitle: created };
    },
    {
      body: t.Object({
        languageCode: t.String({ minLength: 2 }),
        label: t.String({ minLength: 1 }),
        format: t.Optional(t.Union([t.Literal("VTT"), t.Literal("ASS")])),
        url: t.String({ minLength: 1 }),
        storageKey: t.Optional(t.String()),
        isDefault: t.Optional(t.Boolean()),
      }),
    }
  )
  .delete("/subtitles/:subtitleId", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(episodeSubtitles).where(eq(episodeSubtitles.id, params.subtitleId));
    return { ok: true };
  })
  .get("/storage/status", async ({ request, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    return getStorageStatus();
  })
  .post(
    "/storage/presign",
    async ({ request, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      return createPresignedUploadUrl({
        folder: body.folder,
        filename: body.filename,
        contentType: body.contentType,
      });
    },
    {
      body: t.Object({
        folder: t.Union([
          t.Literal("posters"),
          t.Literal("banners"),
          t.Literal("thumbnails"),
          t.Literal("videos"),
          t.Literal("raw-videos"),
          t.Literal("subtitles"),
        ]),
        filename: t.String({ minLength: 1 }),
        contentType: t.String({ minLength: 1 }),
      }),
    }
  )
  .post(
    "/episodes/:episodeId/transcode",
    async ({ request, params, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const ep = await db.query.episodes.findFirst({
        where: eq(episodes.id, params.episodeId),
      });
      if (!ep) {
        set.status = 404;
        return { error: "Episódio não encontrado." };
      }

      const [job] = await db
        .insert(mediaJobs)
        .values({
          episodeId: ep.id,
          rawStorageKey: body.rawStorageKey.trim(),
          sourceLabel: body.sourceLabel?.trim() || "HLS Adaptativo (Transcodificado)",
          audioType: body.audioType ?? "SUB",
          status: "PENDING",
          progressPercent: 0,
          currentStep: "Na fila aguardando worker FFmpeg",
        })
        .returning();

      set.status = 201;
      return { job };
    },
    {
      body: t.Object({
        rawStorageKey: t.String({ minLength: 1 }),
        sourceLabel: t.Optional(t.String()),
        audioType: t.Optional(
          t.Union([t.Literal("SUB"), t.Literal("DUB"), t.Literal("RAW")])
        ),
      }),
    }
  )
  .get(
    "/media-jobs",
    async ({ request, query, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const statusFilter =
        query.status === "PENDING" ||
        query.status === "PROCESSING" ||
        query.status === "COMPLETED" ||
        query.status === "FAILED"
          ? query.status
          : null;

      const rows = await db
        .select({
          id: mediaJobs.id,
          episodeId: mediaJobs.episodeId,
          episodeNumber: episodes.episodeNumber,
          episodeTitle: episodes.title,
          seasonNumber: seasons.seasonNumber,
          titleId: titles.id,
          titleName: titles.title,
          titleSlug: titles.slug,
          rawStorageKey: mediaJobs.rawStorageKey,
          sourceLabel: mediaJobs.sourceLabel,
          audioType: mediaJobs.audioType,
          status: mediaJobs.status,
          progressPercent: mediaJobs.progressPercent,
          currentStep: mediaJobs.currentStep,
          outputPlaylistUrl: mediaJobs.outputPlaylistUrl,
          outputThumbnailUrl: mediaJobs.outputThumbnailUrl,
          outputMetadata: mediaJobs.outputMetadata,
          errorMessage: mediaJobs.errorMessage,
          attempts: mediaJobs.attempts,
          maxAttempts: mediaJobs.maxAttempts,
          startedAt: mediaJobs.startedAt,
          completedAt: mediaJobs.completedAt,
          createdAt: mediaJobs.createdAt,
          updatedAt: mediaJobs.updatedAt,
        })
        .from(mediaJobs)
        .innerJoin(episodes, eq(mediaJobs.episodeId, episodes.id))
        .innerJoin(seasons, eq(episodes.seasonId, seasons.id))
        .innerJoin(titles, eq(episodes.titleId, titles.id))
        .where(statusFilter ? eq(mediaJobs.status, statusFilter) : undefined)
        .orderBy(desc(mediaJobs.createdAt))
        .limit(100);

      return {
        jobs: rows.map((r) => ({
          ...r,
          startedAt: r.startedAt ? r.startedAt.toISOString() : null,
          completedAt: r.completedAt ? r.completedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
      }),
    }
  )
  .post("/media-jobs/:id/retry", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const [updated] = await db
      .update(mediaJobs)
      .set({
        status: "PENDING",
        progressPercent: 0,
        currentStep: "Reenfileirado manualmente",
        errorMessage: null,
        attempts: 0,
        lockedAt: null,
        completedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(mediaJobs.id, params.id))
      .returning();

    if (!updated) {
      set.status = 404;
      return { error: "Job não encontrado." };
    }

    return { job: updated };
  })
  .delete("/media-jobs/:id", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(mediaJobs).where(eq(mediaJobs.id, params.id));
    return { ok: true };
  })
  .get(
    "/anilist/search",
    async ({ request, query, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const existingTitles = await db
        .select({ id: titles.id, anilistId: titles.anilistId })
        .from(titles);
      const importedMap = new Map<number, string>();
      for (const row of existingTitles) {
        if (row.anilistId) importedMap.set(row.anilistId, row.id);
      }

      try {
        const type =
          query.type === "ANIME" || query.type === "DONGHUA" ? query.type : "";
        const results = await searchAniListMedia({
          query: query.q,
          type,
          page: Number(query.page ?? 1),
          importedMap,
        });
        return { results };
      } catch (error) {
        set.status = 502;
        return {
          error:
            error instanceof Error
              ? error.message
              : "Erro ao consultar AniList API.",
        };
      }
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        type: t.Optional(t.String()),
        page: t.Optional(t.String()),
      }),
    }
  )
  .post(
    "/anilist/import",
    async ({ request, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const already = await db.query.titles.findFirst({
        where: eq(titles.anilistId, body.anilistId),
      });
      if (already) {
        return { title: already, alreadyExisted: true };
      }

      const media = await fetchAniListMediaById(body.anilistId, new Map());
      if (!media) {
        set.status = 404;
        return { error: "Título não encontrado no AniList." };
      }

      const baseSlug = slugify(media.title) || `anilist-${media.anilistId}`;
      const existingSlug = await db.query.titles.findFirst({
        where: eq(titles.slug, baseSlug),
      });
      const finalSlug = existingSlug ? `${baseSlug}-${media.anilistId}` : baseSlug;

      const [createdTitle] = await db
        .insert(titles)
        .values({
          slug: finalSlug,
          anilistId: media.anilistId,
          title: media.title,
          originalTitle: media.originalTitle,
          type: media.type,
          status: media.status,
          synopsis: media.synopsis,
          posterUrl: media.posterUrl,
          bannerUrl: media.bannerUrl,
          trailerUrl: media.trailerUrl,
          releaseYear: media.releaseYear,
          studio: media.studio,
          country: media.country,
          ageRating: body.ageRating ?? "14",
          featured: body.featured ?? false,
          averageRating: media.averageScore ?? 0,
        })
        .returning();

      // Map or create genres
      const genreIds: string[] = [];
      for (const engGenre of media.genres) {
        const mapped = mapAniListGenre(engGenre);
        const existingGenre = await db.query.genres.findFirst({
          where: eq(genres.slug, mapped.slug),
        });
        if (existingGenre) {
          genreIds.push(existingGenre.id);
        } else {
          const [newGenre] = await db
            .insert(genres)
            .values({ slug: mapped.slug, name: mapped.name })
            .onConflictDoNothing()
            .returning();
          if (newGenre) genreIds.push(newGenre.id);
        }
      }

      if (genreIds.length > 0) {
        await db
          .insert(titleGenres)
          .values(genreIds.map((genreId) => ({ titleId: createdTitle.id, genreId })))
          .onConflictDoNothing();
      }

      // Create Season 1 automatically so admin can start uploading episodes right away
      await db.insert(seasons).values({
        titleId: createdTitle.id,
        seasonNumber: 1,
        name: "Temporada 1",
        releaseYear: media.releaseYear,
      });

      set.status = 201;
      return { title: createdTitle, alreadyExisted: false };
    },
    {
      body: t.Object({
        anilistId: t.Number(),
        ageRating: t.Optional(t.String()),
        featured: t.Optional(t.Boolean()),
      }),
    }
  )
  .get("/schedule", async ({ request, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    const entries = await db
      .select()
      .from(scheduleEntries)
      .orderBy(asc(scheduleEntries.dayOfWeek), asc(scheduleEntries.airTime));

    if (entries.length === 0) return { entries: [] };

    const titleRows = await db
      .select()
      .from(titles)
      .where(
        inArray(
          titles.id,
          [...new Set(entries.map((e) => e.titleId))]
        )
      );
    const hydrated = await hydrateTitleSummaries(titleRows);
    const titleMap = new Map(hydrated.map((t) => [t.id, t]));

    return {
      entries: entries
        .map((e) => {
          const title = titleMap.get(e.titleId);
          if (!title) return null;
          return { ...e, title };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    };
  })
  .post(
    "/schedule",
    async ({ request, body, set }) => {
      const err = await ensureAdmin(request, set);
      if (err) return err;

      const [created] = await db
        .insert(scheduleEntries)
        .values({
          titleId: body.titleId,
          dayOfWeek: Math.max(0, Math.min(6, Math.floor(body.dayOfWeek))),
          airTime: body.airTime.trim() || "12:00",
          nextEpisodeNumber: body.nextEpisodeNumber ?? null,
          note: body.note?.trim() || null,
          active: true,
        })
        .returning();

      set.status = 201;
      return { entry: created };
    },
    {
      body: t.Object({
        titleId: t.String(),
        dayOfWeek: t.Number({ minimum: 0, maximum: 6 }),
        airTime: t.String(),
        nextEpisodeNumber: t.Optional(t.Union([t.Number(), t.Null()])),
        note: t.Optional(t.String()),
      }),
    }
  )
  .delete("/schedule/:id", async ({ request, params, set }) => {
    const err = await ensureAdmin(request, set);
    if (err) return err;

    await db.delete(scheduleEntries).where(eq(scheduleEntries.id, params.id));
    return { ok: true };
  });
