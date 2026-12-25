import {
  db,
  episodeSources,
  episodes,
  eq,
  mediaJobs,
  sqlClient,
  type MediaJobOutputMetadata,
} from "@anytoons/db";
import { workerEnv } from "./env";

export interface ClaimedMediaJob {
  id: string;
  episodeId: string;
  rawStorageKey: string;
  sourceLabel: string;
  audioType: "SUB" | "DUB" | "RAW";
  attempts: number;
  maxAttempts: number;
}

export async function claimNextMediaJob(): Promise<ClaimedMediaJob | null> {
  const timeoutMinutes = workerEnv.LOCK_TIMEOUT_MINUTES;
  const rows = await sqlClient<
    {
      id: string;
      episode_id: string;
      raw_storage_key: string;
      source_label: string;
      audio_type: "SUB" | "DUB" | "RAW";
      attempts: number;
      max_attempts: number;
    }[]
  >`
    UPDATE media_jobs
    SET
      status = 'PROCESSING',
      locked_at = NOW(),
      started_at = COALESCE(started_at, NOW()),
      attempts = attempts + 1,
      current_step = 'Iniciando processamento',
      updated_at = NOW()
    WHERE id = (
      SELECT id
      FROM media_jobs
      WHERE status = 'PENDING'
         OR (
           status = 'PROCESSING'
           AND locked_at < NOW() - (${timeoutMinutes}::int * INTERVAL '1 minute')
         )
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING
      id,
      episode_id,
      raw_storage_key,
      source_label,
      audio_type,
      attempts,
      max_attempts
  `;

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    episodeId: row.episode_id,
    rawStorageKey: row.raw_storage_key,
    sourceLabel: row.source_label,
    audioType: row.audio_type,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
  };
}

export async function updateMediaJobProgress(
  jobId: string,
  progressPercent: number,
  currentStep: string
): Promise<void> {
  const clamped = Math.max(0, Math.min(99, Math.round(progressPercent)));
  await db
    .update(mediaJobs)
    .set({
      progressPercent: clamped,
      currentStep,
      lockedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(mediaJobs.id, jobId));
}

export async function completeMediaJob(
  job: ClaimedMediaJob,
  params: {
    masterPlaylistUrl: string;
    masterStorageKey: string;
    thumbnailUrl: string | null;
    durationSeconds: number;
    metadata: MediaJobOutputMetadata;
  }
): Promise<void> {
  // Demote previous default sources for this episode so the new HLS stream becomes primary
  await db
    .update(episodeSources)
    .set({ isDefault: false })
    .where(eq(episodeSources.episodeId, job.episodeId));

  await db.insert(episodeSources).values({
    episodeId: job.episodeId,
    label: job.sourceLabel,
    quality: "Auto",
    format: "HLS",
    audioType: job.audioType,
    url: params.masterPlaylistUrl,
    storageKey: params.masterStorageKey,
    isDefault: true,
  });

  const existingEp = await db.query.episodes.findFirst({
    where: eq(episodes.id, job.episodeId),
  });

  if (existingEp) {
    await db
      .update(episodes)
      .set({
        durationSeconds:
          params.durationSeconds > 0
            ? Math.round(params.durationSeconds)
            : existingEp.durationSeconds,
        thumbnailUrl: existingEp.thumbnailUrl || params.thumbnailUrl,
        updatedAt: new Date(),
      })
      .where(eq(episodes.id, job.episodeId));
  }

  await db
    .update(mediaJobs)
    .set({
      status: "COMPLETED",
      progressPercent: 100,
      currentStep: "HLS pronto para reprodução",
      outputPlaylistUrl: params.masterPlaylistUrl,
      outputThumbnailUrl: params.thumbnailUrl,
      outputMetadata: params.metadata,
      errorMessage: null,
      lockedAt: null,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(mediaJobs.id, job.id));
}

export async function failMediaJob(
  job: ClaimedMediaJob,
  errorMessage: string
): Promise<void> {
  const shouldRetry = job.attempts < job.maxAttempts;
  await db
    .update(mediaJobs)
    .set({
      status: shouldRetry ? "PENDING" : "FAILED",
      currentStep: shouldRetry
        ? `Tentativa ${job.attempts}/${job.maxAttempts} falhou — reenfileirado`
        : "Falha definitiva na transcodificação",
      errorMessage: errorMessage.slice(0, 2000),
      lockedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(mediaJobs.id, job.id));
}
