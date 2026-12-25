import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "./app";
import { mapAniListGenre } from "./lib/anilist";
import { createPresignedUploadUrl } from "./lib/storage";
import { resetRateLimitStore } from "./middleware/rate-limit";

describe("@anytoons/api core & security", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  test("GET /api/health returns 200 with security headers", async () => {
    const app = createApp();
    const res = await app.handle(new Request("http://localhost/api/health"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("x-ratelimit-limit")).toBe("240");

    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("anytoons-api");
  });

  test("enforces auth & admin guards with 401 when unauthenticated", async () => {
    const app = createApp({ disableRateLimit: true });

    const protectedEndpoints = [
      { method: "GET", path: "/api/profiles" },
      { method: "GET", path: "/api/watchlist" },
      { method: "GET", path: "/api/notifications" },
      { method: "GET", path: "/api/admin/stats" },
      { method: "GET", path: "/api/admin/titles" },
      { method: "GET", path: "/api/admin/media-jobs" },
      { method: "POST", path: "/api/party" },
    ];

    for (const ep of protectedEndpoints) {
      const res = await app.handle(
        new Request(`http://localhost${ep.path}`, {
          method: ep.method,
          headers:
            ep.method === "POST" ? { "Content-Type": "application/json" } : undefined,
          body:
            ep.method === "POST"
              ? JSON.stringify({ episodeId: "00000000-0000-0000-0000-000000000000" })
              : undefined,
        })
      );
      expect(res.status).toBe(401);
    }
  });

  test("rate limiter blocks excessive /api/auth requests with HTTP 429", async () => {
    const app = createApp({ disableRateLimit: false });

    let lastStatus = 200;
    for (let i = 0; i < 31; i++) {
      const res = await app.handle(
        new Request("http://localhost/api/auth/nonexistent-test", {
          headers: { "x-forwarded-for": "203.0.113.10" },
        })
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  test("mapAniListGenre maps known genres to Portuguese and slugifies unknown ones", () => {
    expect(mapAniListGenre("Action")).toEqual({ slug: "acao", name: "Ação" });
    expect(mapAniListGenre("Sci-Fi")).toEqual({
      slug: "ficcao-cientifica",
      name: "Ficção Científica",
    });
    expect(mapAniListGenre("Mahou Shoujo")).toEqual({
      slug: "mahou-shoujo",
      name: "Mahou Shoujo",
    });
  });

  test("createPresignedUploadUrl sanitizes filenames and preserves folder prefix", () => {
    const res = createPresignedUploadUrl({
      folder: "raw-videos",
      filename: "Soul Land Ep 01 (1080p)!.mp4",
      contentType: "video/mp4",
    });
    expect(res.key.startsWith("raw-videos/")).toBe(true);
    expect(res.key.endsWith("-soul-land-ep-01-1080p-.mp4")).toBe(true);
    expect(res.publicUrl).toContain(res.key);
  });
});

// Full PostgreSQL 19 integration tests (enabled in CI with RUN_DB_TESTS=true)
if (process.env.RUN_DB_TESTS === "true") {
  describe("@anytoons/api PostgreSQL 19 integration", () => {
    test("GET /api/catalog/home returns seeded animes and donghuas", async () => {
      const app = createApp({ disableRateLimit: true });
      const res = await app.handle(
        new Request("http://localhost/api/catalog/home")
      );
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        featured: unknown[];
        trendingAnimes: unknown[];
        trendingDonghuas: unknown[];
      };
      expect(data.featured.length).toBeGreaterThan(0);
      expect(data.trendingAnimes.length).toBeGreaterThan(0);
      expect(data.trendingDonghuas.length).toBeGreaterThan(0);
    });

    test("GET /api/schedule returns weekly simulcast entries", async () => {
      const app = createApp({ disableRateLimit: true });
      const res = await app.handle(new Request("http://localhost/api/schedule"));
      expect(res.status).toBe(200);
      const data = (await res.json()) as { entries: unknown[] };
      expect(data.entries.length).toBeGreaterThan(0);
    });
  });
}
