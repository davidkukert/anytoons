interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export function resetRateLimitStore() {
  buckets.clear();
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

function resolveLimit(pathname: string, method: string): {
  bucketName: string;
  limit: number;
  windowMs: number;
} {
  if (pathname.startsWith("/api/auth/")) {
    return { bucketName: "auth", limit: 30, windowMs: 60_000 };
  }
  if (
    method !== "GET" &&
    method !== "HEAD" &&
    method !== "OPTIONS" &&
    (pathname.startsWith("/api/community/") ||
      pathname.startsWith("/api/party") ||
      pathname.startsWith("/api/admin/storage/"))
  ) {
    return { bucketName: "write", limit: 60, windowMs: 60_000 };
  }
  return { bucketName: "general", limit: 240, windowMs: 60_000 };
}

export function checkRateLimit(request: Request): {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
} {
  // Periodic pruning when map grows large
  if (buckets.size > 5000) {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const url = new URL(request.url);
  const { bucketName, limit, windowMs } = resolveLimit(
    url.pathname,
    request.method
  );
  const ip = getClientIp(request);
  const key = `${bucketName}:${ip}`;
  const now = Date.now();

  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    buckets.set(key, entry);
  }

  entry.count += 1;
  const remaining = Math.max(0, limit - entry.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

  return {
    allowed: entry.count <= limit,
    limit,
    remaining,
    retryAfterSeconds,
  };
}
