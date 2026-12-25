import { Elysia, t } from "elysia";
import {
  and,
  asc,
  db,
  desc,
  episodeComments,
  eq,
  notifications,
  profiles,
  sql,
  titleRatings,
  titles,
} from "@anytoons/db";
import type { CommentDTO } from "@anytoons/shared";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

export const communityRoutes = new Elysia({ prefix: "/api/community" })
  .get("/episodes/:episodeId/comments", async ({ params }) => {
    const rows = await db
      .select({
        id: episodeComments.id,
        episodeId: episodeComments.episodeId,
        parentId: episodeComments.parentId,
        content: episodeComments.content,
        isSpoiler: episodeComments.isSpoiler,
        likesCount: episodeComments.likesCount,
        createdAt: episodeComments.createdAt,
        profileId: profiles.id,
        profileName: profiles.name,
        profileAvatarUrl: profiles.avatarUrl,
      })
      .from(episodeComments)
      .innerJoin(profiles, eq(episodeComments.profileId, profiles.id))
      .where(eq(episodeComments.episodeId, params.episodeId))
      .orderBy(desc(episodeComments.createdAt));

    const allDtos: CommentDTO[] = rows.map((r) => ({
      id: r.id,
      episodeId: r.episodeId,
      parentId: r.parentId,
      content: r.content,
      isSpoiler: r.isSpoiler,
      likesCount: r.likesCount,
      createdAt: r.createdAt.toISOString(),
      profile: {
        id: r.profileId,
        name: r.profileName,
        avatarUrl: r.profileAvatarUrl,
      },
      replies: [],
    }));

    const map = new Map<string, CommentDTO>();
    for (const c of allDtos) {
      map.set(c.id, c);
    }

    const roots: CommentDTO[] = [];
    for (const c of allDtos) {
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.replies!.unshift(c);
      } else {
        roots.push(c);
      }
    }

    return { comments: roots, total: rows.length };
  })
  .post(
    "/episodes/:episodeId/comments",
    async ({ request, params, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Faça login para comentar." };
      }

      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (!activeProfile) {
        set.status = 400;
        return { error: "Selecione um perfil para comentar." };
      }

      const [created] = await db
        .insert(episodeComments)
        .values({
          episodeId: params.episodeId,
          profileId: activeProfile.id,
          parentId: body.parentId ?? null,
          content: body.content.trim(),
          isSpoiler: body.isSpoiler ?? false,
        })
        .returning();

      // Notify parent comment author on reply
      if (body.parentId) {
        const parentComment = await db.query.episodeComments.findFirst({
          where: eq(episodeComments.id, body.parentId),
        });
        if (parentComment && parentComment.profileId !== activeProfile.id) {
          await db
            .insert(notifications)
            .values({
              profileId: parentComment.profileId,
              type: "COMMENT_REPLY",
              title: `${activeProfile.name} respondeu seu comentário`,
              body: body.content.trim().slice(0, 140),
              actionUrl: `/watch/${params.episodeId}`,
            })
            .catch(() => {});
        }
      }

      set.status = 201;
      return {
        comment: {
          id: created.id,
          episodeId: created.episodeId,
          parentId: created.parentId,
          content: created.content,
          isSpoiler: created.isSpoiler,
          likesCount: created.likesCount,
          createdAt: created.createdAt.toISOString(),
          profile: {
            id: activeProfile.id,
            name: activeProfile.name,
            avatarUrl: activeProfile.avatarUrl,
          },
          replies: [],
        },
      };
    },
    {
      body: t.Object({
        content: t.String({ minLength: 1, maxLength: 1200 }),
        isSpoiler: t.Optional(t.Boolean()),
        parentId: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    }
  )
  .post("/comments/:commentId/like", async ({ params, set }) => {
    const [updated] = await db
      .update(episodeComments)
      .set({ likesCount: sql`${episodeComments.likesCount} + 1` })
      .where(eq(episodeComments.id, params.commentId))
      .returning();

    if (!updated) {
      set.status = 404;
      return { error: "Comentário não encontrado." };
    }

    return { likesCount: updated.likesCount };
  })
  .delete("/comments/:commentId", async ({ request, params, set }) => {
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

    const whereClause =
      authCtx.user.role === "admin"
        ? eq(episodeComments.id, params.commentId)
        : and(
            eq(episodeComments.id, params.commentId),
            eq(episodeComments.profileId, activeProfile.id)
          );

    const [deleted] = await db.delete(episodeComments).where(whereClause).returning();
    if (!deleted) {
      set.status = 404;
      return { error: "Comentário não encontrado ou sem permissão." };
    }

    return { ok: true };
  })
  .get("/titles/:titleId/ratings", async ({ params }) => {
    const rows = await db
      .select({
        id: titleRatings.id,
        score: titleRatings.score,
        review: titleRatings.review,
        createdAt: titleRatings.createdAt,
        profileId: profiles.id,
        profileName: profiles.name,
        profileAvatarUrl: profiles.avatarUrl,
      })
      .from(titleRatings)
      .innerJoin(profiles, eq(titleRatings.profileId, profiles.id))
      .where(eq(titleRatings.titleId, params.titleId))
      .orderBy(desc(titleRatings.updatedAt), asc(titleRatings.id))
      .limit(30);

    return {
      ratings: rows.map((r) => ({
        id: r.id,
        score: r.score,
        review: r.review,
        createdAt: r.createdAt.toISOString(),
        profile: {
          id: r.profileId,
          name: r.profileName,
          avatarUrl: r.profileAvatarUrl,
        },
      })),
    };
  })
  .post(
    "/titles/:titleId/ratings",
    async ({ request, params, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Faça login para avaliar este título." };
      }

      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (!activeProfile) {
        set.status = 400;
        return { error: "Selecione um perfil primeiro." };
      }

      const score = Math.min(5, Math.max(1, Math.round(body.score)));

      const [saved] = await db
        .insert(titleRatings)
        .values({
          titleId: params.titleId,
          profileId: activeProfile.id,
          score,
          review: body.review?.trim() || null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [titleRatings.profileId, titleRatings.titleId],
          set: {
            score,
            review: body.review?.trim() || null,
            updatedAt: new Date(),
          },
        })
        .returning();

      // Recompute title average rating
      const [agg] = await db
        .select({
          avg: sql<number>`coalesce(avg(${titleRatings.score}), 0)::float`,
          count: sql<number>`count(*)::int`,
        })
        .from(titleRatings)
        .where(eq(titleRatings.titleId, params.titleId));

      await db
        .update(titles)
        .set({
          averageRating: Number((agg?.avg ?? score).toFixed(2)),
          ratingsCount: agg?.count ?? 1,
          updatedAt: new Date(),
        })
        .where(eq(titles.id, params.titleId));

      return {
        rating: saved,
        averageRating: Number((agg?.avg ?? score).toFixed(2)),
        ratingsCount: agg?.count ?? 1,
      };
    },
    {
      body: t.Object({
        score: t.Number({ minimum: 1, maximum: 5 }),
        review: t.Optional(t.Union([t.String({ maxLength: 1000 }), t.Null()])),
      }),
    }
  );
