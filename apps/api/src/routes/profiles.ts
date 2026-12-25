import { Elysia, t } from "elysia";
import { and, asc, db, eq, profiles } from "@anytoons/db";
import { MAX_PROFILES_PER_ACCOUNT, PROFILE_AVATARS } from "@anytoons/shared";
import { getOptionalAuth } from "../middleware/auth";

export const profileRoutes = new Elysia({ prefix: "/api/profiles" })
  .get("/", async ({ request, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    let rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, authCtx.user.id))
      .orderBy(asc(profiles.createdAt));

    if (rows.length === 0) {
      const [created] = await db
        .insert(profiles)
        .values({
          userId: authCtx.user.id,
          name: authCtx.user.name.split(" ")[0] || "Principal",
          avatarUrl: PROFILE_AVATARS[0].url,
          isKids: false,
        })
        .returning();
      rows = [created];
    }

    return { profiles: rows };
  })
  .post(
    "/",
    async ({ request, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Não autenticado." };
      }

      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, authCtx.user.id));

      if (existing.length >= MAX_PROFILES_PER_ACCOUNT) {
        set.status = 400;
        return {
          error: `Você pode criar no máximo ${MAX_PROFILES_PER_ACCOUNT} perfis por conta.`,
        };
      }

      const [created] = await db
        .insert(profiles)
        .values({
          userId: authCtx.user.id,
          name: body.name.trim(),
          avatarUrl: body.avatarUrl || PROFILE_AVATARS[existing.length % PROFILE_AVATARS.length].url,
          isKids: body.isKids ?? false,
          preferredLanguage: body.preferredLanguage ?? "pt-BR",
          autoplayNext: body.autoplayNext ?? true,
        })
        .returning();

      set.status = 201;
      return { profile: created };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 32 }),
        avatarUrl: t.Optional(t.String()),
        isKids: t.Optional(t.Boolean()),
        preferredLanguage: t.Optional(t.String()),
        autoplayNext: t.Optional(t.Boolean()),
        subtitleStyle: t.Optional(
          t.Object({
            fontSize: t.Union([
              t.Literal("sm"),
              t.Literal("md"),
              t.Literal("lg"),
              t.Literal("xl"),
            ]),
            textColor: t.String(),
            backgroundOpacity: t.Number({ minimum: 0, maximum: 1 }),
            bottomOffset: t.Number({ minimum: 0, maximum: 40 }),
          })
        ),
      }),
    }
  )
  .patch(
    "/:id",
    async ({ request, params, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Não autenticado." };
      }

      const [updated] = await db
        .update(profiles)
        .set({
          ...(body.name !== undefined ? { name: body.name.trim() } : {}),
          ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
          ...(body.isKids !== undefined ? { isKids: body.isKids } : {}),
          ...(body.preferredLanguage !== undefined
            ? { preferredLanguage: body.preferredLanguage }
            : {}),
          ...(body.autoplayNext !== undefined ? { autoplayNext: body.autoplayNext } : {}),
          ...(body.subtitleStyle !== undefined ? { subtitleStyle: body.subtitleStyle } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(profiles.id, params.id), eq(profiles.userId, authCtx.user.id)))
        .returning();

      if (!updated) {
        set.status = 404;
        return { error: "Perfil não encontrado." };
      }

      return { profile: updated };
    },
    {
      body: t.Object({
        name: t.Optional(t.String({ minLength: 1, maxLength: 32 })),
        avatarUrl: t.Optional(t.String()),
        isKids: t.Optional(t.Boolean()),
        preferredLanguage: t.Optional(t.String()),
        autoplayNext: t.Optional(t.Boolean()),
        subtitleStyle: t.Optional(
          t.Object({
            fontSize: t.Union([
              t.Literal("sm"),
              t.Literal("md"),
              t.Literal("lg"),
              t.Literal("xl"),
            ]),
            textColor: t.String(),
            backgroundOpacity: t.Number({ minimum: 0, maximum: 1 }),
            bottomOffset: t.Number({ minimum: 0, maximum: 40 }),
          })
        ),
      }),
    }
  )
  .delete("/:id", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const allProfiles = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, authCtx.user.id));

    if (allProfiles.length <= 1) {
      set.status = 400;
      return { error: "Você precisa manter pelo menos um perfil ativo na conta." };
    }

    const [deleted] = await db
      .delete(profiles)
      .where(and(eq(profiles.id, params.id), eq(profiles.userId, authCtx.user.id)))
      .returning();

    if (!deleted) {
      set.status = 404;
      return { error: "Perfil não encontrado." };
    }

    return { ok: true };
  });
