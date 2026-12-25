import { Elysia, t } from "elysia";
import {
  and,
  asc,
  db,
  eq,
  inArray,
  scheduleEntries,
  titles,
  watchlist,
} from "@anytoons/db";
import { KIDS_ALLOWED_AGE_RATINGS } from "@anytoons/shared";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";
import { hydrateTitleSummaries } from "./catalog";

export const scheduleRoutes = new Elysia({ prefix: "/api/schedule" }).get(
  "/",
  async ({ query, request }) => {
    const authCtx = await getOptionalAuth(request);
    const activeProfile = authCtx
      ? await resolveProfile(request, authCtx.user.id)
      : null;

    const entries = await db
      .select()
      .from(scheduleEntries)
      .where(eq(scheduleEntries.active, true))
      .orderBy(asc(scheduleEntries.dayOfWeek), asc(scheduleEntries.airTime));

    if (entries.length === 0) {
      return { entries: [], kidsModeActive: Boolean(activeProfile?.isKids) };
    }

    const titleIds = [...new Set(entries.map((e) => e.titleId))];
    const titleConditions = [inArray(titles.id, titleIds)];

    if (query.type === "ANIME" || query.type === "DONGHUA") {
      titleConditions.push(eq(titles.type, query.type));
    }

    if (activeProfile?.isKids) {
      titleConditions.push(
        inArray(titles.ageRating, [...KIDS_ALLOWED_AGE_RATINGS])
      );
    }

    const titleRows = await db
      .select()
      .from(titles)
      .where(and(...titleConditions));

    const hydrated = await hydrateTitleSummaries(titleRows);
    const titleById = new Map(hydrated.map((item) => [item.id, item]));

    let watchlistIds = new Set<string>();
    if (activeProfile) {
      const wlRows = await db
        .select({ titleId: watchlist.titleId })
        .from(watchlist)
        .where(eq(watchlist.profileId, activeProfile.id));
      watchlistIds = new Set(wlRows.map((w) => w.titleId));
    }

    const result = entries
      .map((entry) => {
        const title = titleById.get(entry.titleId);
        if (!title) return null;
        return {
          id: entry.id,
          titleId: entry.titleId,
          dayOfWeek: entry.dayOfWeek,
          airTime: entry.airTime,
          nextEpisodeNumber: entry.nextEpisodeNumber,
          note: entry.note,
          active: entry.active,
          inWatchlist: watchlistIds.has(entry.titleId),
          title,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return {
      entries: result,
      kidsModeActive: Boolean(activeProfile?.isKids),
    };
  },
  {
    query: t.Object({
      type: t.Optional(t.String()),
    }),
  }
);
