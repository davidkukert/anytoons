"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Film,
  Link2,
  Loader2,
  Play,
  Plus,
  Subtitles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  MEDIA_JOB_STATUS_LABELS,
  type AudioType,
  type EpisodeSourceDTO,
  type EpisodeSubtitleDTO,
  type MediaJobStatus,
  type TitleSummaryDTO,
  type VideoFormat,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import {
  MediaUploadInput,
  uploadFileToStorage,
} from "@/components/media-upload-input";

interface AdminEpisodeLatestJob {
  id: string;
  status: MediaJobStatus;
  progressPercent: number;
  currentStep: string;
  errorMessage: string | null;
}

interface AdminEpisode {
  id: string;
  episodeNumber: number;
  title: string;
  synopsis: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  sources: EpisodeSourceDTO[];
  subtitles: EpisodeSubtitleDTO[];
  latestJob: AdminEpisodeLatestJob | null;
}

interface AdminSeason {
  id: string;
  seasonNumber: number;
  name: string;
  releaseYear: number | null;
  episodes: AdminEpisode[];
}

interface AdminTitleDetail extends TitleSummaryDTO {
  seasons: AdminSeason[];
}

export default function AdminTitleDetailPage() {
  const params = useParams<{ id: string }>();
  const [title, setTitle] = useState<AdminTitleDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Add season form
  const [seasonNumber, setSeasonNumber] = useState(1);
  const [seasonName, setSeasonName] = useState("Temporada 1");

  // Add episode form
  const [targetSeasonId, setTargetSeasonId] = useState<string>("");
  const [epNumber, setEpNumber] = useState(1);
  const [epTitle, setEpTitle] = useState("");
  const [epSynopsis, setEpSynopsis] = useState("");
  const [epThumbnailUrl, setEpThumbnailUrl] = useState("");
  const [epDuration, setEpDuration] = useState(1440);
  const [ingestMode, setIngestMode] = useState<"upload" | "url">("upload");
  const [videoUrl, setVideoUrl] = useState(
    "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
  );
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("HLS");
  const [audioType, setAudioType] = useState<AudioType>("SUB");
  const [subtitleUrl, setSubtitleUrl] = useState("/subtitles/demo-pt-br.vtt");

  // Raw video upload state for new episode
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submittingEp, setSubmittingEp] = useState(false);
  const [epFeedback, setEpFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Upload raw video for an existing episode
  const [uploadingExistingId, setUploadingExistingId] = useState<string | null>(null);
  const [existingUploadPct, setExistingUploadPct] = useState(0);
  const existingVideoInputRef = useRef<HTMLInputElement>(null);
  const targetExistingEpRef = useRef<string | null>(null);

  const loadTitle = useCallback(async () => {
    if (!params?.id) return;
    try {
      const res = await apiFetch<{ title: AdminTitleDetail }>(
        `/api/admin/titles/${params.id}`
      );
      setTitle(res.title);
      if (res.title.seasons.length > 0) {
        const lastSeason = res.title.seasons[res.title.seasons.length - 1];
        setTargetSeasonId((prev) => prev || lastSeason.id);
        setSeasonNumber(lastSeason.seasonNumber + 1);
        setSeasonName(`Temporada ${lastSeason.seasonNumber + 1}`);
        setEpNumber(lastSeason.episodes.length + 1);
      }
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    setLoading(true);
    loadTitle();
  }, [loadTitle]);

  // Auto-refresh while any episode has an active job
  useEffect(() => {
    const hasActiveJob = title?.seasons.some((s) =>
      s.episodes.some(
        (e) =>
          e.latestJob?.status === "PENDING" ||
          e.latestJob?.status === "PROCESSING"
      )
    );
    if (!hasActiveJob) return;
    const timer = setInterval(() => {
      loadTitle();
    }, 3500);
    return () => clearInterval(timer);
  }, [title, loadTitle]);

  const handleAddSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;
    await apiFetch(`/api/admin/titles/${title.id}/seasons`, {
      method: "POST",
      body: JSON.stringify({
        seasonNumber: Number(seasonNumber),
        name: seasonName,
      }),
    });
    await loadTitle();
  };

  const handleDeleteSeason = async (seasonId: string) => {
    if (!window.confirm("Remover esta temporada e todos os seus episódios?")) return;
    await apiFetch(`/api/admin/seasons/${seasonId}`, { method: "DELETE" });
    setTargetSeasonId("");
    await loadTitle();
  };

  const handleAddEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSeasonId) return;
    setSubmittingEp(true);
    setEpFeedback(null);
    setUploadProgress(0);

    try {
      let rawStorageKey: string | undefined;

      if (ingestMode === "upload") {
        if (!rawFile) {
          setEpFeedback({
            type: "err",
            text: "Selecione um arquivo de vídeo (.mp4, .mkv, .mov) ou alterne para o modo URL direta.",
          });
          return;
        }
        const uploaded = await uploadFileToStorage(
          rawFile,
          "raw-videos",
          setUploadProgress
        );
        rawStorageKey = uploaded.key;
      }

      await apiFetch(`/api/admin/seasons/${targetSeasonId}/episodes`, {
        method: "POST",
        body: JSON.stringify({
          episodeNumber: Number(epNumber),
          title: epTitle,
          synopsis: epSynopsis || undefined,
          thumbnailUrl: epThumbnailUrl || undefined,
          durationSeconds: Number(epDuration),
          ...(ingestMode === "upload"
            ? {
                rawStorageKey,
                audioType,
                sourceLabel: "HLS Adaptativo (FFmpeg)",
              }
            : {
                videoUrl,
                videoFormat,
                audioType,
              }),
          subtitleUrl: subtitleUrl || undefined,
        }),
      });

      setEpTitle("");
      setEpSynopsis("");
      setEpThumbnailUrl("");
      setRawFile(null);
      setUploadProgress(0);
      setEpFeedback({
        type: "ok",
        text:
          ingestMode === "upload"
            ? "Episódio criado e vídeo enviado para a fila de transcodificação HLS!"
            : "Episódio publicado com sucesso!",
      });
      await loadTitle();
    } catch (err) {
      setEpFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao publicar episódio.",
      });
    } finally {
      setSubmittingEp(false);
    }
  };

  const triggerTranscodeForExisting = (episodeId: string) => {
    targetExistingEpRef.current = episodeId;
    existingVideoInputRef.current?.click();
  };

  const handleExistingFileSelected = async (file: File | undefined) => {
    const episodeId = targetExistingEpRef.current;
    if (!file || !episodeId) return;
    setUploadingExistingId(episodeId);
    setExistingUploadPct(0);
    setEpFeedback(null);
    try {
      const uploaded = await uploadFileToStorage(
        file,
        "raw-videos",
        setExistingUploadPct
      );
      await apiFetch(`/api/admin/episodes/${episodeId}/transcode`, {
        method: "POST",
        body: JSON.stringify({
          rawStorageKey: uploaded.key,
          sourceLabel: "HLS Adaptativo (FFmpeg)",
          audioType: "SUB",
        }),
      });
      setEpFeedback({
        type: "ok",
        text: "Vídeo enviado e enfileirado para transcodificação HLS!",
      });
      await loadTitle();
    } catch (err) {
      setEpFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao enfileirar transcodificação.",
      });
    } finally {
      setUploadingExistingId(null);
      if (existingVideoInputRef.current) existingVideoInputRef.current.value = "";
    }
  };

  const handleDeleteEpisode = async (episodeId: string) => {
    if (!window.confirm("Remover este episódio?")) return;
    await apiFetch(`/api/admin/episodes/${episodeId}`, { method: "DELETE" });
    await loadTitle();
  };

  if (loading || !title) {
    return (
      <div className="py-12 text-center text-zinc-400">
        {loading ? "Carregando dados do título..." : "Título não encontrado."}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <input
        ref={existingVideoInputRef}
        type="file"
        accept="video/*,.mkv"
        onChange={(e) => handleExistingFileSelected(e.target.files?.[0])}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/titles"
            className="rounded-xl border border-white/10 p-2 text-zinc-300 hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h2 className="text-2xl font-black text-white">{title.title}</h2>
            <p className="text-xs text-zinc-400">
              Gerencie temporadas, episódios, uploads diretos S3/MinIO, fila FFmpeg HLS e
              legendas WebVTT.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/jobs"
            className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
          >
            <Cpu className="h-3.5 w-3.5" />
            Ver Fila FFmpeg
          </Link>
          <Link
            href={`/title/${title.slug}`}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
          >
            Página pública →
          </Link>
        </div>
      </div>

      {epFeedback && (
        <div
          className={`rounded-2xl border p-3.5 text-xs font-medium ${
            epFeedback.type === "ok"
              ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/30 bg-rose-950/30 text-rose-200"
          }`}
        >
          {epFeedback.text}
        </div>
      )}

      {/* Add Season + Add Episode Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* New Season */}
        <form
          onSubmit={handleAddSeason}
          className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
        >
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
            <Plus className="h-4 w-4 text-orange-400" />
            Nova Temporada
          </h3>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Número</label>
              <input
                type="number"
                min={1}
                required
                value={seasonNumber}
                onChange={(e) => setSeasonNumber(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome / Arco</label>
              <input
                type="text"
                required
                value={seasonName}
                onChange={(e) => setSeasonName(e.target.value)}
                placeholder="Ex: Arco da Academia Shrek"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
            >
              Adicionar Temporada
            </button>
          </div>
        </form>

        {/* New Episode */}
        <form
          onSubmit={handleAddEpisode}
          className="rounded-2xl border border-white/10 bg-[#12121a] p-5 lg:col-span-2"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Film className="h-4 w-4 text-orange-400" />
              Novo Episódio
            </h3>

            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl border border-white/10 bg-[#09090d] p-1">
              <button
                type="button"
                onClick={() => setIngestMode("upload")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  ingestMode === "upload"
                    ? "bg-cyan-500 text-slate-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload + FFmpeg HLS
              </button>
              <button
                type="button"
                onClick={() => setIngestMode("url")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  ingestMode === "url"
                    ? "bg-orange-500 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                URL Direta
              </button>
            </div>
          </div>

          {title.seasons.length === 0 ? (
            <p className="text-sm text-zinc-400">
              Crie uma temporada ao lado antes de adicionar episódios.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Temporada</label>
                <select
                  value={targetSeasonId}
                  onChange={(e) => setTargetSeasonId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                >
                  {title.seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      T{s.seasonNumber} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">Nº Ep</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={epNumber}
                    onChange={(e) => setEpNumber(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    Duração (seg)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={epDuration}
                    onChange={(e) => setEpDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-400">
                  Título do Episódio *
                </label>
                <input
                  type="text"
                  required
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  placeholder="Ex: O Despertar da Chama Celestial"
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                />
              </div>

              {/* Upload raw video OR Direct URL */}
              {ingestMode === "upload" ? (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-zinc-400">
                    Arquivo de Vídeo Bruto (.mp4, .mkv, .mov) → Transcodificação HLS
                    automática *
                  </label>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-cyan-500/30 bg-[#09090d] px-4 py-6 text-center transition hover:border-cyan-400">
                    <UploadCloud className="mb-2 h-7 w-7 text-cyan-400" />
                    <span className="text-sm font-bold text-white">
                      {rawFile
                        ? `${rawFile.name} (${(rawFile.size / (1024 * 1024)).toFixed(1)} MB)`
                        : "Clique para selecionar o arquivo de vídeo"}
                    </span>
                    <span className="mt-1 text-xs text-zinc-500">
                      Será enviado direto ao MinIO/R2/S3 e convertido pelo worker FFmpeg
                      em 1080p/720p/480p + thumbnail automática.
                    </span>
                    <input
                      type="file"
                      accept="video/*,.mkv"
                      onChange={(e) => setRawFile(e.target.files?.[0] ?? null)}
                      className="hidden"
                    />
                  </label>
                  {submittingEp && uploadProgress > 0 && (
                    <div className="mt-2">
                      <div className="mb-1 flex justify-between text-xs text-cyan-300">
                        <span>Enviando vídeo para o storage...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-cyan-400 transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-zinc-400">
                      URL do Vídeo (HLS .m3u8 ou MP4 direto) *
                    </label>
                    <input
                      type="url"
                      required
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">Formato</label>
                    <select
                      value={videoFormat}
                      onChange={(e) => setVideoFormat(e.target.value as VideoFormat)}
                      className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                    >
                      <option value="HLS">HLS (.m3u8)</option>
                      <option value="MP4">MP4 Direto</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs text-zinc-400">Áudio</label>
                <select
                  value={audioType}
                  onChange={(e) => setAudioType(e.target.value as AudioType)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
                >
                  <option value="SUB">Legendado (SUB)</option>
                  <option value="DUB">Dublado (DUB)</option>
                  <option value="RAW">Original (RAW)</option>
                </select>
              </div>

              <div className={ingestMode === "upload" ? "" : "sm:col-span-2"}>
                <MediaUploadInput
                  label="Thumbnail (opcional — worker gera automaticamente)"
                  folder="thumbnails"
                  value={epThumbnailUrl}
                  onChange={(url) => setEpThumbnailUrl(url)}
                  accept="image/*"
                />
              </div>

              <div className="sm:col-span-2">
                <MediaUploadInput
                  label="Legenda WebVTT (.vtt) ou Fansub (.ass / .ssa) — opcional"
                  folder="subtitles"
                  value={subtitleUrl}
                  onChange={(url) => setSubtitleUrl(url)}
                  accept=".vtt,.ass,.ssa,text/vtt"
                  placeholder="/subtitles/demo-pt-br.ass ou .vtt"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-400">Sinopse</label>
                <textarea
                  rows={2}
                  value={epSynopsis}
                  onChange={(e) => setEpSynopsis(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] p-2.5 text-sm text-white"
                />
              </div>

              <div className="flex justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={submittingEp}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50"
                >
                  {submittingEp && <Loader2 className="h-4 w-4 animate-spin" />}
                  {ingestMode === "upload"
                    ? "Enviar Vídeo & Enfileirar HLS"
                    : "Publicar Episódio"}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Existing Seasons & Episodes */}
      <div className="space-y-4">
        {title.seasons.map((season) => (
          <div
            key={season.id}
            className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Temporada {season.seasonNumber}: {season.name}
                </h3>
                <p className="text-xs text-zinc-400">
                  {season.episodes.length} episódio(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteSeason(season.id)}
                className="flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover temporada
              </button>
            </div>

            {season.episodes.length === 0 ? (
              <p className="text-sm text-zinc-500">Sem episódios nesta temporada.</p>
            ) : (
              <div className="space-y-2">
                {season.episodes.map((ep) => {
                  const isUploadingHere = uploadingExistingId === ep.id;
                  return (
                    <div
                      key={ep.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-white/5 bg-[#09090d] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-bold text-white">
                          Ep {ep.episodeNumber} — {ep.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                          {ep.sources.map((s) => (
                            <span
                              key={s.id}
                              className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-orange-300"
                            >
                              {s.format} • {s.audioType} ({s.quality})
                            </span>
                          ))}
                          {ep.subtitles.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-300">
                              <Subtitles className="h-3 w-3" />
                              {ep.subtitles.length} legenda(s)
                            </span>
                          )}
                          {ep.latestJob && (
                            <Link
                              href="/admin/jobs"
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                                ep.latestJob.status === "COMPLETED"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : ep.latestJob.status === "FAILED"
                                  ? "bg-rose-500/15 text-rose-300"
                                  : "bg-cyan-500/15 text-cyan-300"
                              }`}
                            >
                              {ep.latestJob.status === "PROCESSING" && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {ep.latestJob.status === "COMPLETED" && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              FFmpeg: {MEDIA_JOB_STATUS_LABELS[ep.latestJob.status]}
                              {ep.latestJob.status === "PROCESSING"
                                ? ` (${ep.latestJob.progressPercent}%)`
                                : ""}
                            </Link>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isUploadingHere}
                          onClick={() => triggerTranscodeForExisting(ep.id)}
                          className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                        >
                          {isUploadingHere ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="h-3.5 w-3.5" />
                          )}
                          {isUploadingHere
                            ? `Enviando ${existingUploadPct}%`
                            : "Upload & HLS"}
                        </button>
                        <Link
                          href={`/watch/${ep.id}`}
                          className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-500"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Testar Player
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteEpisode(ep.id)}
                          className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                          title="Excluir episódio"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
