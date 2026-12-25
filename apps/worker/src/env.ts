export const workerEnv = {
  POLL_INTERVAL_MS: Number(process.env.WORKER_POLL_MS ?? 3000),
  LOCK_TIMEOUT_MINUTES: Number(process.env.WORKER_LOCK_TIMEOUT_MINUTES ?? 15),
  TMP_DIR: process.env.WORKER_TMP_DIR ?? "/tmp/anytoons-worker",
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  S3_REGION: process.env.S3_REGION ?? "auto",
  S3_BUCKET: process.env.S3_BUCKET ?? "anytoons-media",
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID ?? "",
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY ?? "",
  S3_PUBLIC_URL: process.env.S3_PUBLIC_URL ?? "http://localhost:9000/anytoons-media",
};
