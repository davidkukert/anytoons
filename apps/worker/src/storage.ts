import { S3Client } from "bun";
import { workerEnv } from "./env";

export function isWorkerStorageConfigured(): boolean {
  return Boolean(
    workerEnv.S3_ACCESS_KEY_ID &&
      workerEnv.S3_SECRET_ACCESS_KEY &&
      workerEnv.S3_BUCKET
  );
}

let cachedClient: S3Client | null = null;

function getClient(): S3Client {
  if (!cachedClient) {
    cachedClient = new S3Client({
      accessKeyId: workerEnv.S3_ACCESS_KEY_ID,
      secretAccessKey: workerEnv.S3_SECRET_ACCESS_KEY,
      bucket: workerEnv.S3_BUCKET,
      endpoint: workerEnv.S3_ENDPOINT,
      region: workerEnv.S3_REGION,
    });
  }
  return cachedClient;
}

export function buildPublicUrl(storageKey: string): string {
  return `${workerEnv.S3_PUBLIC_URL.replace(/\/$/, "")}/${storageKey.replace(/^\//, "")}`;
}

export async function downloadObjectToFile(
  storageKey: string,
  destinationPath: string
): Promise<void> {
  const client = getClient();
  const s3File = client.file(storageKey);
  const exists = await s3File.exists();
  if (!exists) {
    throw new Error(`Arquivo bruto não encontrado no storage: ${storageKey}`);
  }
  const bytes = await s3File.bytes();
  await Bun.write(destinationPath, bytes);
}

export async function uploadLocalFile(
  localPath: string,
  storageKey: string,
  contentType: string
): Promise<string> {
  const client = getClient();
  const localFile = Bun.file(localPath);
  const bytes = await localFile.bytes();
  await client.write(storageKey, bytes, { type: contentType });
  return buildPublicUrl(storageKey);
}
