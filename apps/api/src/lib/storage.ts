import { S3Client } from "bun";
import type { MediaUploadFolder, PresignResponseDTO, StorageStatusDTO } from "@anytoons/shared";
import { env } from "../env";

export function isStorageConfigured(): boolean {
  return Boolean(env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.S3_BUCKET);
}

export function getStorageStatus(): StorageStatusDTO {
  return {
    configured: isStorageConfigured(),
    endpoint: env.S3_ENDPOINT,
    bucket: env.S3_BUCKET,
    publicUrl: env.S3_PUBLIC_URL,
  };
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
  folder: MediaUploadFolder;
  filename: string;
  contentType: string;
}): PresignResponseDTO {
  const safeName = params.filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const key = `${params.folder}/${Date.now()}-${safeName || "file"}`;
  const publicUrl = `${env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;

  if (!isStorageConfigured()) {
    return {
      configured: false,
      key,
      uploadUrl: null,
      publicUrl,
      message:
        "Storage S3/R2/MinIO não configurado nas variáveis de ambiente. Configure S3_ACCESS_KEY_ID e S3_SECRET_ACCESS_KEY no .env ou cole uma URL direta.",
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
