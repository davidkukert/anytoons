import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { env } from "./env";
import { auth } from "./lib/auth";
import { checkRateLimit } from "./middleware/rate-limit";
import { catalogRoutes } from "./routes/catalog";
import { episodeRoutes } from "./routes/episodes";
import { profileRoutes } from "./routes/profiles";
import { watchlistRoutes } from "./routes/watchlist";
import { historyRoutes } from "./routes/history";
import { communityRoutes } from "./routes/community";
import { adminRoutes } from "./routes/admin";
import { scheduleRoutes } from "./routes/schedule";
import { notificationRoutes } from "./routes/notifications";
import { partyRoutes } from "./routes/party";

export function createApp(options?: { disableRateLimit?: boolean }) {
  const disableRateLimit =
    options?.disableRateLimit ?? process.env.DISABLE_RATE_LIMIT === "true";

  return new Elysia()
    .use(
      cors({
        origin: [env.WEB_URL, "http://localhost:3000", "http://127.0.0.1:3000"],
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "x-profile-id"],
      })
    )
    .onBeforeHandle(({ request, set }) => {
      set.headers["x-content-type-options"] = "nosniff";
      set.headers["x-frame-options"] = "SAMEORIGIN";
      set.headers["referrer-policy"] = "strict-origin-when-cross-origin";

      if (disableRateLimit || request.method === "OPTIONS") return;

      const rl = checkRateLimit(request);
      set.headers["x-ratelimit-limit"] = String(rl.limit);
      set.headers["x-ratelimit-remaining"] = String(rl.remaining);

      if (!rl.allowed) {
        set.status = 429;
        set.headers["retry-after"] = String(rl.retryAfterSeconds);
        return {
          error: "Muitas requisições. Tente novamente em alguns segundos.",
          retryAfterSeconds: rl.retryAfterSeconds,
        };
      }
    })
    .get("/api/health", () => ({
      status: "ok",
      service: "anytoons-api",
      version: "0.2.3",
      timestamp: new Date().toISOString(),
    }))
    .all("/api/auth/*", ({ request }) => auth.handler(request))
    .use(catalogRoutes)
    .use(episodeRoutes)
    .use(profileRoutes)
    .use(watchlistRoutes)
    .use(historyRoutes)
    .use(communityRoutes)
    .use(scheduleRoutes)
    .use(notificationRoutes)
    .use(partyRoutes)
    .use(adminRoutes);
}

export type App = ReturnType<typeof createApp>;
