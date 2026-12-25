import { S3Client } from "bun";
import { env } from "../env";

export function isStorageConfigured(): boolean {
  return Boolean(env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.S3_BUCKET);
}

function getS3Client(): S3Client {
  return new S3Client({
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    bucket: env.S3_BUCKET,
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
  });
}

export function createPresignedUploadUrl(params: {
  folder: "posters" | "banners" | "thumbnails" | "videos" | "subtitles";
  filename: string;
  contentType: string;
}) {
  const safeName = params.filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const key = `${params.folder}/${Date.now()}-${safeName}`;
  const publicUrl = `${env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;

  if (!isStorageConfigured()) {
    return {
      configured: false,
      key,
      uploadUrl: null,
      publicUrl,
      message:
        "Storage S3/R2/MinIO não configurado nas variáveis de ambiente. Você ainda pode colar URLs diretas HLS/MP4 ou configurar S3_ACCESS_KEY_ID e S3_SECRET_ACCESS_KEY.",
    };
  }

  const client = getS3Client();
  const uploadUrl = client.presign(key, {
    method: "PUT",
    expiresIn: 3600,
    type: params.contentType,
  });

  return {
    configured: true,
    key,
    uploadUrl,
    publicUrl,
  };
}
