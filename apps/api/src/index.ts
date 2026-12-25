import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { env } from "./env";
import { auth } from "./lib/auth";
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

const app = new Elysia()
  .use(
    cors({
      origin: [env.WEB_URL, "http://localhost:3000", "http://127.0.0.1:3000"],
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "x-profile-id"],
    })
  )
  .get("/api/health", () => ({
    status: "ok",
    service: "anytoons-api",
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
  .use(adminRoutes)
  .listen(env.PORT);

console.log(
  `🚀 Anytoons API rodando em http://${app.server?.hostname}:${app.server?.port}`
);

export type App = typeof app;
