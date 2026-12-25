import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";

export interface VideoProbeInfo {
  durationSeconds: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface HlsRenditionSpec {
  name: string;
  height: number;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  maxRateKbps: number;
  bufSizeKbps: number;
}

export interface TranscodeHlsOutput {
  masterPlaylistPath: string;
  renditions: {
    name: string;
    height: number;
    bitrateKbps: number;
    relativePlaylistPath: string;
  }[];
  generatedFiles: {
    localPath: string;
    relativePath: string;
    contentType: string;
  }[];
}

export async function checkFfmpegBinaries(): Promise<boolean> {
  try {
    const [ff, fp] = await Promise.all([
      Bun.spawn(["ffmpeg", "-version"], { stdout: "ignore", stderr: "ignore" }).exited,
      Bun.spawn(["ffprobe", "-version"], { stdout: "ignore", stderr: "ignore" }).exited,
    ]);
    return ff === 0 && fp === 0;
  } catch {
    return false;
  }
}

export async function probeVideo(inputPath: string): Promise<VideoProbeInfo> {
  const proc = Bun.spawn(
    [
      "ffprobe",
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      inputPath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    throw new Error(`ffprobe falhou (${exitCode}): ${stderr.trim()}`);
  }

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: {
      codec_type?: string;
      width?: number;
      height?: number;
      duration?: string;
    }[];
  };

  const streams = parsed.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const durationSeconds = Number(
    parsed.format?.duration ?? videoStream?.duration ?? 0
  );

  return {
    durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : 0,
    width: videoStream?.width ?? 1280,
    height: videoStream?.height ?? 720,
    hasAudio: Boolean(audioStream),
  };
}

export async function generateThumbnail(
  inputPath: string,
  outputPath: string,
  durationSeconds: number
): Promise<void> {
  const seek = durationSeconds > 10 ? Math.min(durationSeconds * 0.15, 60) : 1;
  const proc = Bun.spawn(
    [
      "ffmpeg",
      "-y",
      "-ss",
      String(Math.floor(seek)),
      "-i",
      inputPath,
      "-frames:v",
      "1",
      "-vf",
      "scale='min(1280,iw)':-2",
      "-q:v",
      "3",
      outputPath,
    ],
    { stdout: "ignore", stderr: "pipe" }
  );

  const [stderr, exitCode] = await Promise.all([
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    throw new Error(`Falha ao gerar thumbnail (${exitCode}): ${stderr.slice(-400)}`);
  }
}

export function selectRenditions(sourceHeight: number): HlsRenditionSpec[] {
  const specs: HlsRenditionSpec[] = [];

  if (sourceHeight >= 900) {
    specs.push({
      name: "1080p",
      height: 1080,
      videoBitrateKbps: 4500,
      audioBitrateKbps: 160,
      maxRateKbps: 4800,
      bufSizeKbps: 7000,
    });
  }
  if (sourceHeight >= 600) {
    specs.push({
      name: "720p",
      height: 720,
      videoBitrateKbps: 2400,
      audioBitrateKbps: 128,
      maxRateKbps: 2600,
      bufSizeKbps: 4000,
    });
  }

  const baseHeight = sourceHeight >= 480 ? 480 : Math.max(240, Math.floor(sourceHeight / 2) * 2);
  specs.push({
    name: `${baseHeight}p`,
    height: baseHeight,
    videoBitrateKbps: 1100,
    audioBitrateKbps: 96,
    maxRateKbps: 1250,
    bufSizeKbps: 2000,
  });

  return specs;
}

async function runSingleRendition(params: {
  inputPath: string;
  renditionDir: string;
  spec: HlsRenditionSpec;
  probe: VideoProbeInfo;
  onRenditionProgress: (ratio: number) => Promise<void>;
}) {
  await mkdir(params.renditionDir, { recursive: true });
  const playlistPath = path.join(params.renditionDir, "index.m3u8");
  const segmentPattern = path.join(params.renditionDir, "seg_%04d.ts");

  const args = [
    "ffmpeg",
    "-y",
    "-i",
    params.inputPath,
    "-vf",
    `scale=-2:${params.spec.height}`,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-profile:v",
    "main",
    "-crf",
    "21",
    "-b:v",
    `${params.spec.videoBitrateKbps}k`,
    "-maxrate",
    `${params.spec.maxRateKbps}k`,
    "-bufsize",
    `${params.spec.bufSizeKbps}k`,
    "-g",
    "48",
    "-keyint_min",
    "48",
    "-sc_threshold",
    "0",
  ];

  if (params.probe.hasAudio) {
    args.push(
      "-c:a",
      "aac",
      "-b:a",
      `${params.spec.audioBitrateKbps}k`,
      "-ac",
      "2"
    );
  } else {
    args.push("-an");
  }

  args.push(
    "-f",
    "hls",
    "-hls_time",
    "6",
    "-hls_playlist_type",
    "vod",
    "-hls_flags",
    "independent_segments",
    "-hls_segment_filename",
    segmentPattern,
    "-progress",
    "pipe:1",
    "-nostats",
    playlistPath
  );

  const proc = Bun.spawn(args, {
    stdout: "pipe",
    stderr: "pipe",
  });

  const stderrPromise = new Response(proc.stderr).text();

  // Stream FFmpeg progress lines
  const reader = proc.stdout.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let lastReportedAt = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (line.startsWith("out_time_us=")) {
        const us = Number(line.slice("out_time_us=".length).trim());
        if (Number.isFinite(us) && params.probe.durationSeconds > 0) {
          const now = Date.now();
          if (now - lastReportedAt > 1500) {
            lastReportedAt = now;
            const ratio = Math.max(
              0,
              Math.min(1, us / 1_000_000 / params.probe.durationSeconds)
            );
            await params.onRenditionProgress(ratio);
          }
        }
      }
    }
  }

  const [stderr, exitCode] = await Promise.all([stderrPromise, proc.exited]);
  if (exitCode !== 0) {
    throw new Error(
      `FFmpeg falhou na qualidade ${params.spec.name} (${exitCode}): ${stderr.slice(-500)}`
    );
  }
}

export async function transcodeToMultiBitrateHls(params: {
  inputPath: string;
  outputDir: string;
  probe: VideoProbeInfo;
  onProgress: (percent: number, step: string) => Promise<void>;
}): Promise<TranscodeHlsOutput> {
  const specs = selectRenditions(params.probe.height);
  const aspectRatio =
    params.probe.height > 0 ? params.probe.width / params.probe.height : 16 / 9;

  const masterLines = ["#EXTM3U", "#EXT-X-VERSION:3"];
  const renditions: TranscodeHlsOutput["renditions"] = [];
  const generatedFiles: TranscodeHlsOutput["generatedFiles"] = [];

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const dirName = `v${spec.name}`;
    const renditionDir = path.join(params.outputDir, dirName);

    await params.onProgress(
      15 + Math.round((i / specs.length) * 65),
      `Transcodificando ${spec.name} (${i + 1}/${specs.length})`
    );

    await runSingleRendition({
      inputPath: params.inputPath,
      renditionDir,
      spec,
      probe: params.probe,
      onRenditionProgress: async (ratio) => {
        const overall = 15 + ((i + ratio) / specs.length) * 65;
        await params.onProgress(
          overall,
          `Transcodificando ${spec.name} (${Math.round(ratio * 100)}%)`
        );
      },
    });

    const width = Math.round((spec.height * aspectRatio) / 2) * 2;
    const totalBitrateBps = (spec.videoBitrateKbps + spec.audioBitrateKbps) * 1000;
    const relativePlaylistPath = `${dirName}/index.m3u8`;

    masterLines.push(
      `#EXT-X-STREAM-INF:BANDWIDTH=${totalBitrateBps},RESOLUTION=${width}x${spec.height}`,
      relativePlaylistPath
    );

    renditions.push({
      name: spec.name,
      height: spec.height,
      bitrateKbps: spec.videoBitrateKbps,
      relativePlaylistPath,
    });

    const files = await readdir(renditionDir);
    for (const fileName of files) {
      generatedFiles.push({
        localPath: path.join(renditionDir, fileName),
        relativePath: `${dirName}/${fileName}`,
        contentType: fileName.endsWith(".m3u8")
          ? "application/vnd.apple.mpegurl"
          : "video/MP2T",
      });
    }
  }

  const masterPlaylistPath = path.join(params.outputDir, "master.m3u8");
  await Bun.write(masterPlaylistPath, `${masterLines.join("\n")}\n`);
  generatedFiles.push({
    localPath: masterPlaylistPath,
    relativePath: "master.m3u8",
    contentType: "application/vnd.apple.mpegurl",
  });

  return {
    masterPlaylistPath,
    renditions,
    generatedFiles,
  };
}
