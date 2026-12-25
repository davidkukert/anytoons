export const env = {
  PORT: Number(process.env.API_PORT ?? 4000),
  API_URL: process.env.API_URL ?? "http://localhost:4000",
  WEB_URL: process.env.WEB_URL ?? "http://localhost:3000",
  BETTER_AUTH_SECRET:
    process.env.BETTER_AUTH_SECRET ??
    "anytoons-dev-secret-change-in-production-min-32-chars",
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? "http://localhost:4000",
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  S3_REGION: process.env.S3_REGION ?? "auto",
  S3_BUCKET: process.env.S3_BUCKET ?? "anytoons-media",
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID ?? "",
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY ?? "",
  S3_PUBLIC_URL: process.env.S3_PUBLIC_URL ?? "http://localhost:9000/anytoons-media",
};
