"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Film,
  Play,
  Plus,
  Subtitles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type {
  AudioType,
  EpisodeSourceDTO,
  EpisodeSubtitleDTO,
  TitleSummaryDTO,
  VideoFormat,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

interface AdminEpisode {
  id: string;
  episodeNumber: number;
  title: string;
  synopsis: string | null;
  durationSeconds: number;
  sources: EpisodeSourceDTO[];
  subtitles: EpisodeSubtitleDTO[];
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

  // Add episode form (per active season)
  const [targetSeasonId, setTargetSeasonId] = useState<string>("");
  const [epNumber, setEpNumber] = useState(1);
  const [epTitle, setEpTitle] = useState("");
  const [epSynopsis, setEpSynopsis] = useState("");
  const [epDuration, setEpDuration] = useState(1440);
  const [videoUrl, setVideoUrl] = useState(
    "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
  );
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("HLS");
  const [audioType, setAudioType] = useState<AudioType>("SUB");
  const [subtitleUrl, setSubtitleUrl] = useState("/subtitles/demo-pt-br.vtt");
  const [storageInfo, setStorageInfo] = useState<string | null>(null);

  const loadTitle = useCallback(async () => {
    if (!params?.id) return;
    setLoading(true);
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
    loadTitle();
  }, [loadTitle]);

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
    await apiFetch(`/api/admin/seasons/${targetSeasonId}/episodes`, {
      method: "POST",
      body: JSON.stringify({
        episodeNumber: Number(epNumber),
        title: epTitle,
        synopsis: epSynopsis || undefined,
        durationSeconds: Number(epDuration),
        videoUrl,
        videoFormat,
        audioType,
        subtitleUrl: subtitleUrl || undefined,
      }),
    });
    setEpTitle("");
    setEpSynopsis("");
    await loadTitle();
  };

  const handleDeleteEpisode = async (episodeId: string) => {
    if (!window.confirm("Remover este episódio?")) return;
    await apiFetch(`/api/admin/episodes/${episodeId}`, { method: "DELETE" });
    await loadTitle();
  };

  const handlePresignCheck = async () => {
    setStorageInfo(null);
    const res = await apiFetch<{
      configured: boolean;
      publicUrl: string;
      uploadUrl: string | null;
      message?: string;
    }>("/api/admin/storage/presign", {
      method: "POST",
      body: JSON.stringify({
        folder: "videos",
        filename: `episode-${epNumber}.m3u8`,
        contentType: "application/vnd.apple.mpegurl",
      }),
    });
    setStorageInfo(
      res.configured
        ? `URL assinada S3/R2/MinIO gerada! Destino público: ${res.publicUrl}`
        : res.message || "Storage S3/R2/MinIO não configurado."
    );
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
              Gerencie temporadas, episódios, fontes HLS/MP4 e legendas WebVTT.
            </p>
          </div>
        </div>
        <Link
          href={`/title/${title.slug}`}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
        >
          Ver página pública →
        </Link>
      </div>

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
              Novo Episódio (HLS / MP4)
            </h3>
            <button
              type="button"
              onClick={handlePresignCheck}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Testar Presigned S3/R2/MinIO
            </button>
          </div>

          {storageInfo && (
            <div className="mb-4 rounded-xl border border-cyan-500/30 bg-cyan-950/40 p-3 text-xs text-cyan-200">
              {storageInfo}
            </div>
          )}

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
                  <label className="mb-1 block text-xs text-zinc-400">Duração (seg)</label>
                  <input
                    type="number"
                    min={60}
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

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-400">
                  URL do Vídeo (HLS .m3u8 ou MP4 direto / S3 / R2) *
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

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-400">
                  URL Legenda WebVTT (.vtt) — opcional
                </label>
                <input
                  type="text"
                  value={subtitleUrl}
                  onChange={(e) => setSubtitleUrl(e.target.value)}
                  placeholder="/subtitles/demo-pt-br.vtt ou https://..."
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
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
                  className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-400"
                >
                  Publicar Episódio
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
                {season.episodes.map((ep) => (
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
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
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
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
