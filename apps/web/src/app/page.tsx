"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Play, ShieldCheck, Sparkles } from "lucide-react";
import {
  formatDuration,
  MEDIA_TYPE_LABELS,
  type ContinueWatchingItemDTO,
  type HomeFeedDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";
import { HeroBanner } from "@/components/hero-banner";
import { ContentRow } from "@/components/content-row";

export default function HomePage() {
  const { user, activeProfile } = useApp();
  const [feed, setFeed] = useState<HomeFeedDTO | null>(null);
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<HomeFeedDTO>("/api/catalog/home", {
      profileId: activeProfile?.id,
    })
      .then((data) => {
        if (!active) return;
        setFeed(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar catálogo.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeProfile?.id]);

  useEffect(() => {
    if (!user || !activeProfile) {
      setContinueWatching([]);
      return;
    }
    apiFetch<{ items: ContinueWatchingItemDTO[] }>("/api/history/continue-watching", {
      profileId: activeProfile.id,
    })
      .then((data) => setContinueWatching(data.items))
      .catch(() => setContinueWatching([]));
  }, [user, activeProfile]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[460px] animate-pulse rounded-3xl bg-white/5" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !feed) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
        <div className="mb-4 rounded-full bg-orange-500/15 p-4 text-orange-400">
          <Sparkles className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-white">Conecte a API do Anytoons</h2>
        <p className="mt-2 text-sm text-zinc-400">
          {error || "Não foi possível carregar o feed inicial."} Certifique-se de que o
          PostgreSQL 19 e o servidor Elysia (`bun run dev:api`) estão em execução.
        </p>
      </div>
    );
  }

  return (
    <div className="pb-10">
      {feed.kidsModeActive && (
        <div className="border-b border-cyan-500/20 bg-cyan-950/40 px-4 py-2 text-center text-xs font-semibold text-cyan-200">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            Modo Kids ativo ({activeProfile?.name}): exibindo apenas obras com
            classificação até 12+.
          </span>
        </div>
      )}

      <HeroBanner titles={feed.featured} />

      {/* Quick genre bar */}
      {feed.genres.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-8">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-2">
            <Link
              href="/schedule"
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-4 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/35 transition hover:bg-emerald-500/25"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendário da Semana
            </Link>
            <Link
              href="/catalog?type=ANIME"
              className="shrink-0 rounded-full bg-orange-500/20 px-4 py-1.5 text-xs font-bold text-orange-300 ring-1 ring-orange-500/40 transition hover:bg-orange-500/30"
            >
              Todos os Animes
            </Link>
            <Link
              href="/catalog?type=DONGHUA"
              className="shrink-0 rounded-full bg-cyan-500/20 px-4 py-1.5 text-xs font-bold text-cyan-300 ring-1 ring-cyan-500/40 transition hover:bg-cyan-500/30"
            >
              Todos os Donghuas
            </Link>
            {feed.genres.map((genre) => (
              <Link
                key={genre.id}
                href={`/catalog?genre=${genre.slug}`}
                className="shrink-0 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
              >
                {genre.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Continue Watching */}
      {continueWatching.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-7 w-1.5 rounded-full bg-emerald-400" />
              <div>
                <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                  Continuar assistindo
                </h2>
                <p className="text-xs text-zinc-400">
                  Perfil ativo: {activeProfile?.name}
                </p>
              </div>
            </div>
            <Link
              href="/my-list?tab=history"
              className="text-xs font-semibold text-orange-400 hover:text-orange-300 sm:text-sm"
            >
              Ver histórico →
            </Link>
          </div>

          <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
            {continueWatching.map((item) => {
              const pct = Math.min(
                100,
                Math.round((item.progressSeconds / Math.max(1, item.durationSeconds)) * 100)
              );
              return (
                <Link
                  key={item.episodeId}
                  href={`/watch/${item.episodeId}`}
                  className="group relative w-[270px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#12121a] transition hover:-translate-y-1 hover:border-white/25"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.titleName}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                    <span
                      className={`absolute left-2.5 top-2.5 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        item.titleType === "DONGHUA"
                          ? "bg-cyan-500 text-slate-950"
                          : "bg-orange-500 text-white"
                      }`}
                    >
                      {MEDIA_TYPE_LABELS[item.titleType]}
                    </span>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg">
                        <Play className="ml-0.5 h-5 w-5 fill-white" />
                      </div>
                    </div>
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-semibold text-zinc-200">
                      <span>
                        T{item.seasonNumber} • Ep {item.episodeNumber}
                      </span>
                      <span>
                        {formatDuration(item.progressSeconds)} /{" "}
                        {formatDuration(item.durationSeconds)}
                      </span>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                      <div
                        className="h-full bg-orange-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-1 text-sm font-bold text-white group-hover:text-orange-400">
                      {item.titleName}
                    </p>
                    <p className="line-clamp-1 text-xs text-zinc-400">
                      {item.episodeTitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {feed.recommended && feed.recommended.length > 0 && (
        <ContentRow
          title="Recomendados para você"
          subtitle={`Baseado nos gêneros favoritos do perfil ${activeProfile?.name ?? ""}`}
          accent="amber"
          items={feed.recommended}
        />
      )}

      <ContentRow
        title="Donghuas em Alta"
        subtitle="Cultivo, xianxia, ficção científica e animação chinesa de altíssimo nível"
        accent="cyan"
        seeAllHref="/catalog?type=DONGHUA"
        items={feed.trendingDonghuas}
      />

      <ContentRow
        title="Animes Populares"
        subtitle="Os lançamentos e favoritos mais assistidos da temporada"
        accent="orange"
        seeAllHref="/catalog?type=ANIME"
        items={feed.trendingAnimes}
      />

      <ContentRow
        title="Melhor Avaliados pela Comunidade"
        subtitle="Notas mais altas entre Animes e Donghuas"
        accent="amber"
        seeAllHref="/catalog?sort=rating"
        items={feed.topRated}
      />

      <ContentRow
        title="Atualizados Recentemente"
        subtitle="Novos episódios e obras adicionadas ao catálogo"
        accent="orange"
        seeAllHref="/catalog?sort=newest"
        items={feed.recentlyUpdated}
      />
    </div>
  );
}
