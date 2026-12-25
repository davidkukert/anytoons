import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { sqlClient } from "@anytoons/db";
import { workerEnv } from "./env";
import {
  claimNextMediaJob,
  completeMediaJob,
  failMediaJob,
  updateMediaJobProgress,
  type ClaimedMediaJob,
} from "./queue";
import {
  downloadObjectToFile,
  isWorkerStorageConfigured,
  uploadLocalFile,
} from "./storage";
import {
  checkFfmpegBinaries,
  generateThumbnail,
  probeVideo,
  transcodeToMultiBitrateHls,
} from "./transcoder";

let shuttingDown = false;

async function processJob(job: ClaimedMediaJob): Promise<void> {
  const jobWorkDir = path.join(workerEnv.TMP_DIR, job.id);
  const ext = path.extname(job.rawStorageKey) || ".mp4";
  const rawLocalPath = path.join(jobWorkDir, `source${ext}`);
  const hlsLocalDir = path.join(jobWorkDir, "hls");
  const thumbLocalPath = path.join(jobWorkDir, "thumbnail.jpg");

  console.log(
    `🎬 [Worker] Processando job ${job.id} (ep=${job.episodeId}, key=${job.rawStorageKey}, tentativa=${job.attempts}/${job.maxAttempts})`
  );

  try {
    await mkdir(hlsLocalDir, { recursive: true });

    // 1. Download raw video
    await updateMediaJobProgress(job.id, 5, "Baixando vídeo bruto do storage");
    await downloadObjectToFile(job.rawStorageKey, rawLocalPath);

    // 2. Probe metadata
    await updateMediaJobProgress(job.id, 10, "Analisando resolução e duração (ffprobe)");
    const probe = await probeVideo(rawLocalPath);

    // 3. Generate thumbnail
    let uploadedThumbUrl: string | null = null;
    try {
      await updateMediaJobProgress(job.id, 13, "Gerando thumbnail automática");
      await generateThumbnail(rawLocalPath, thumbLocalPath, probe.durationSeconds);
      uploadedThumbUrl = await uploadLocalFile(
        thumbLocalPath,
        `thumbnails/${job.episodeId}-${job.id}.jpg`,
        "image/jpeg"
      );
    } catch (thumbErr) {
      console.warn(`⚠️ [Worker] Thumbnail falhou (continuando):`, thumbErr);
    }

    // 4. Transcode to multi-bitrate HLS
    const hlsOutput = await transcodeToMultiBitrateHls({
      inputPath: rawLocalPath,
      outputDir: hlsLocalDir,
      probe,
      onProgress: async (percent, step) => {
        await updateMediaJobProgress(job.id, percent, step);
      },
    });

    // 5. Upload all HLS segments and playlists
    const basePrefix = `hls/${job.episodeId}/${job.id}`;
    const totalFiles = hlsOutput.generatedFiles.length;
    let masterPlaylistUrl = "";
    const masterStorageKey = `${basePrefix}/master.m3u8`;

    for (let i = 0; i < totalFiles; i++) {
      const f = hlsOutput.generatedFiles[i];
      const targetKey = `${basePrefix}/${f.relativePath}`;
      const url = await uploadLocalFile(f.localPath, targetKey, f.contentType);
      if (f.relativePath === "master.m3u8") {
        masterPlaylistUrl = url;
      }

      if (i % 5 === 0 || i === totalFiles - 1) {
        const uploadPct = 82 + Math.round(((i + 1) / Math.max(1, totalFiles)) * 16);
        await updateMediaJobProgress(
          job.id,
          uploadPct,
          `Enviando segmentos HLS (${i + 1}/${totalFiles})`
        );
      }
    }

    // 6. Mark complete & attach source
    await completeMediaJob(job, {
      masterPlaylistUrl,
      masterStorageKey,
      thumbnailUrl: uploadedThumbUrl,
      durationSeconds: probe.durationSeconds,
      metadata: {
        durationSeconds: Math.round(probe.durationSeconds),
        sourceWidth: probe.width,
        sourceHeight: probe.height,
        renditions: hlsOutput.renditions.map((r) => ({
          name: r.name,
          height: r.height,
          bitrateKbps: r.bitrateKbps,
          playlistKey: `${basePrefix}/${r.relativePlaylistPath}`,
        })),
        segmentCount: totalFiles,
      },
    });

    console.log(
      `✅ [Worker] Job ${job.id} concluído! Playlist: ${masterPlaylistUrl}`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌ [Worker] Job ${job.id} falhou:`, message);
    await failMediaJob(job, message);
  } finally {
    await rm(jobWorkDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("⚙️  Anytoons Media Worker iniciando...");

  if (!isWorkerStorageConfigured()) {
    console.warn(
      "⚠️  Storage S3/R2/MinIO não configurado (S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY). Jobs falharão até o storage ser configurado no .env."
    );
  }

  const hasFfmpeg = await checkFfmpegBinaries();
  if (!hasFfmpeg) {
    console.warn(
      "⚠️  ffmpeg/ffprobe não encontrados no PATH local. Instale o ffmpeg ou rode o worker via Docker: docker compose --profile worker up -d"
    );
  } else {
    console.log("✅ ffmpeg e ffprobe detectados.");
  }

  console.log(
    `📡 Monitorando fila media_jobs no PostgreSQL 19 a cada ${workerEnv.POLL_INTERVAL_MS}ms...`
  );

  process.on("SIGINT", () => {
    console.log("\n🛑 Encerrando Anytoons Media Worker...");
    shuttingDown = true;
  });
  process.on("SIGTERM", () => {
    console.log("\n🛑 Encerrando Anytoons Media Worker...");
    shuttingDown = true;
  });

  while (!shuttingDown) {
    try {
      const job = await claimNextMediaJob();
      if (job) {
        if (!hasFfmpeg && !(await checkFfmpegBinaries())) {
          await failMediaJob(
            job,
            "FFmpeg não instalado no ambiente do worker. Instale ffmpeg ou execute `docker compose --profile worker up -d`."
          );
        } else {
          await processJob(job);
        }
        continue;
      }
    } catch (err) {
      console.error("❌ [Worker] Erro no loop da fila:", err);
    }

    await sleep(workerEnv.POLL_INTERVAL_MS);
  }

  await sqlClient.end();
  process.exit(0);
}

main();
