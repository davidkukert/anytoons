"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ListVideo,
  Play,
} from "lucide-react";
import {
  formatDuration,
  MEDIA_TYPE_LABELS,
  type EpisodePlaybackDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";
import { VideoPlayer } from "@/components/video-player";
import { CommentsSection } from "@/components/comments-section";

export default function WatchPage() {
  const params = useParams<{ episodeId: string }>();
  const router = useRouter();
  const { user, activeProfile } = useApp();

  const [data, setData] = useState<EpisodePlaybackDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params?.episodeId) return;
    let active = true;
    setLoading(true);
    apiFetch<EpisodePlaybackDTO>(`/api/episodes/${params.episodeId}`, {
      profileId: activeProfile?.id,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params?.episodeId, activeProfile?.id]);

  const handleProgressSync = useCallback(
    (progressSeconds: number, durationSeconds: number, completed?: boolean) => {
      if (!user || !data) return;
      apiFetch("/api/history/progress", {
        method: "POST",
        body: JSON.stringify({
          episodeId: data.episode.id,
          progressSeconds,
          durationSeconds,
          completed,
        }),
      }).catch(() => {});
    },
    [user, data]
  );

  const handleNextEpisode = useCallback(() => {
    if (data?.nextEpisodeId) {
      router.push(`/watch/${data.nextEpisodeId}`);
    }
  }, [data?.nextEpisodeId, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-white">Episódio não encontrado</h1>
        <Link
          href="/catalog"
          className="mt-4 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const { episode, title, seasonEpisodes, previousEpisodeId, nextEpisodeId } = data;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/title/${title.slug}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-300 transition hover:text-orange-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para {title.title}
        </Link>
        <span
          className={`rounded-full px-3 py-0.5 text-xs font-extrabold uppercase ${
            title.type === "DONGHUA"
              ? "bg-cyan-500/20 text-cyan-300"
              : "bg-orange-500/20 text-orange-300"
          }`}
        >
          {MEDIA_TYPE_LABELS[title.type]} • Temporada {episode.seasonNumber}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Player + Info + Comments */}
        <div className="lg:col-span-8 xl:col-span-9">
          <VideoPlayer
            episodeId={episode.id}
            title={`${title.title} — T${episode.seasonNumber} Ep ${episode.episodeNumber}: ${episode.title}`}
            posterUrl={episode.thumbnailUrl || title.bannerUrl}
            sources={episode.sources}
            subtitles={episode.subtitles}
            initialProgressSeconds={data.watchProgress?.progressSeconds ?? 0}
            introStartSeconds={episode.introStartSeconds}
            introEndSeconds={episode.introEndSeconds}
            nextEpisodeId={nextEpisodeId}
            autoplayNext={activeProfile?.autoplayNext ?? true}
            onProgressSync={handleProgressSync}
            onNextEpisode={handleNextEpisode}
          />

          {/* Episode Navigation + Details */}
          <div className="mt-5 rounded-2xl border border-white/10 bg-[#12121a] p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  {title.title} • {episode.seasonName}
                </p>
                <h1 className="mt-1 text-xl font-black text-white sm:text-2xl">
                  Episódio {episode.episodeNumber}: {episode.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(episode.durationSeconds)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {episode.viewsCount.toLocaleString("pt-BR")} visualizações
                  </span>
                  {episode.airDate && <span>Exibido em {episode.airDate}</span>}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {previousEpisodeId && (
                  <Link
                    href={`/watch/${previousEpisodeId}`}
                    className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/15"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Anterior
                  </Link>
                )}
                {nextEpisodeId && (
                  <Link
                    href={`/watch/${nextEpisodeId}`}
                    className="flex items-center gap-1 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-400"
                  >
                    Próximo
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>

            {episode.synopsis && (
              <p className="mt-4 border-t border-white/10 pt-4 text-sm leading-relaxed text-zinc-300">
                {episode.synopsis}
              </p>
            )}
          </div>

          <CommentsSection episodeId={episode.id} />
        </div>

        {/* Episode Selector Sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="sticky top-20 rounded-2xl border border-white/10 bg-[#12121a] p-4">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ListVideo className="h-4 w-4 text-orange-400" />
                <h2 className="text-sm font-extrabold text-white">
                  {episode.seasonName}
                </h2>
              </div>
              <span className="text-xs text-zinc-400">
                {seasonEpisodes.length} eps
              </span>
            </div>

            <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1">
              {seasonEpisodes.map((ep) => {
                const isCurrent = ep.id === episode.id;
                return (
                  <Link
                    key={ep.id}
                    href={`/watch/${ep.id}`}
                    className={`group flex gap-3 rounded-xl border p-2 transition ${
                      isCurrent
                        ? "border-orange-500/60 bg-orange-500/15"
                        : "border-transparent bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                      <img
                        src={ep.thumbnailUrl || title.bannerUrl}
                        alt={ep.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <Play
                          className={`h-4 w-4 ${
                            isCurrent
                              ? "fill-orange-400 text-orange-400"
                              : "fill-white text-white opacity-80"
                          }`}
                        />
                      </div>
                      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[10px] font-bold text-white">
                        {ep.episodeNumber}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-center overflow-hidden">
                      <p
                        className={`line-clamp-2 text-xs font-bold ${
                          isCurrent
                            ? "text-orange-300"
                            : "text-white group-hover:text-orange-400"
                        }`}
                      >
                        Ep {ep.episodeNumber} • {ep.title}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {formatDuration(ep.durationSeconds)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
