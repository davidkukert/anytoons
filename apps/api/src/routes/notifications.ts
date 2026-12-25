import { Elysia } from "elysia";
import { and, db, desc, eq, notifications } from "@anytoons/db";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

export const notificationRoutes = new Elysia({ prefix: "/api/notifications" })
  .get("/", async ({ request, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) {
      return { notifications: [], unreadCount: 0 };
    }

    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.profileId, activeProfile.id))
      .orderBy(desc(notifications.createdAt))
      .limit(40);

    const unreadCount = rows.filter((r) => !r.read).length;

    return {
      notifications: rows.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        body: r.body,
        actionUrl: r.actionUrl,
        read: r.read,
        createdAt: r.createdAt.toISOString(),
      })),
      unreadCount,
    };
  })
  .post("/read-all", async ({ request, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) return { ok: true };

    await db
      .update(notifications)
      .set({ read: true })
      .where(
        and(
          eq(notifications.profileId, activeProfile.id),
          eq(notifications.read, false)
        )
      );

    return { ok: true };
  })
  .post("/:id/read", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) return { ok: true };

    await db
      .update(notifications)
      .set({ read: true })
      .where(
        and(
          eq(notifications.id, params.id),
          eq(notifications.profileId, activeProfile.id)
        )
      );

    return { ok: true };
  })
  .delete("/:id", async ({ request, params, set }) => {
    const authCtx = await getOptionalAuth(request);
    if (!authCtx) {
      set.status = 401;
      return { error: "Não autenticado." };
    }

    const activeProfile = await resolveProfile(request, authCtx.user.id);
    if (!activeProfile) return { ok: true };

    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.id, params.id),
          eq(notifications.profileId, activeProfile.id)
        )
      );

    return { ok: true };
  });
