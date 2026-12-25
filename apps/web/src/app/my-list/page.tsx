"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bookmark, Clock, Play, Trash2 } from "lucide-react";
import {
  formatDuration,
  MEDIA_TYPE_LABELS,
  WATCHLIST_STATUS_LABELS,
  WATCHLIST_STATUSES,
  type ContinueWatchingItemDTO,
  type WatchlistItemDTO,
  type WatchlistStatus,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";
import { TitleCard } from "@/components/title-card";

function MyListContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "history" ? "history" : "watchlist";
  const { user, activeProfile, isAuthLoading } = useApp();

  const [tab, setTab] = useState<"watchlist" | "history">(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [watchlist, setWatchlist] = useState<WatchlistItemDTO[]>([]);
  const [history, setHistory] = useState<ContinueWatchingItemDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !activeProfile) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{ items: WatchlistItemDTO[] }>("/api/watchlist", {
        profileId: activeProfile.id,
      }),
      apiFetch<{ items: ContinueWatchingItemDTO[] }>("/api/history", {
        profileId: activeProfile.id,
      }),
    ])
      .then(([wl, hist]) => {
        if (!active) return;
        setWatchlist(wl.items);
        setHistory(hist.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, activeProfile]);

  const updateStatus = async (titleId: string, listStatus: WatchlistStatus) => {
    await apiFetch(`/api/watchlist/${titleId}`, {
      method: "PATCH",
      body: JSON.stringify({ listStatus }),
    });
    setWatchlist((prev) =>
      prev.map((item) =>
        item.id === titleId ? { ...item, listStatus } : item
      )
    );
  };

  const removeFromList = async (titleId: string) => {
    await apiFetch(`/api/watchlist/${titleId}`, { method: "DELETE" });
    setWatchlist((prev) => prev.filter((item) => item.id !== titleId));
  };

  const removeHistoryItem = async (episodeId: string) => {
    await apiFetch(`/api/history/${episodeId}`, { method: "DELETE" });
    setHistory((prev) => prev.filter((item) => item.episodeId !== episodeId));
  };

  if (isAuthLoading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 text-center text-zinc-400">
        Carregando...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <Bookmark className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
        <h1 className="text-2xl font-bold text-white">Sua lista personalizada</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Faça login para salvar seus Animes e Donghuas favoritos e acompanhar seu histórico.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Entrar agora
        </Link>
      </div>
    );
  }

  const filteredWatchlist =
    statusFilter === "ALL"
      ? watchlist
      : watchlist.filter((item) => item.listStatus === statusFilter);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-black text-white">Minha Biblioteca</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Perfil ativo: <strong className="text-white">{activeProfile?.name}</strong>
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#12121a] p-1">
          <button
            type="button"
            onClick={() => setTab("watchlist")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
              tab === "watchlist"
                ? "bg-orange-500 text-white"
                : "text-zinc-300 hover:text-white"
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Minha Lista ({watchlist.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
              tab === "history"
                ? "bg-orange-500 text-white"
                : "text-zinc-300 hover:text-white"
            }`}
          >
            <Clock className="h-4 w-4" />
            Histórico ({history.length})
          </button>
        </div>
      </div>

      {tab === "watchlist" && watchlist.length > 0 && (
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
              statusFilter === "ALL"
                ? "bg-orange-500 text-white"
                : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            Todos ({watchlist.length})
          </button>
          {WATCHLIST_STATUSES.map((st) => {
            const count = watchlist.filter((w) => w.listStatus === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? "bg-orange-500 text-white"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {WATCHLIST_STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : tab === "watchlist" ? (
        filteredWatchlist.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">
            <p className="text-lg font-bold text-white">
              {watchlist.length === 0
                ? "Sua lista está vazia"
                : "Nenhum título com este status"}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Explore o catálogo e organize seus Animes e Donghuas por status.
            </p>
            <Link
              href="/catalog"
              className="mt-4 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
            >
              Explorar catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredWatchlist.map((t) => (
              <div key={t.id} className="flex flex-col gap-2">
                <TitleCard title={t} />
                <div className="flex items-center gap-1.5">
                  <select
                    value={t.listStatus}
                    onChange={(e) =>
                      updateStatus(t.id, e.target.value as WatchlistStatus)
                    }
                    className="flex-1 rounded-xl border border-white/10 bg-[#12121a] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 outline-none focus:border-orange-500"
                  >
                    {WATCHLIST_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {WATCHLIST_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeFromList(t.id)}
                    className="rounded-xl border border-white/10 bg-[#12121a] p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                    title="Remover da lista"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <p className="text-lg font-bold text-white">Nenhum episódio assistido ainda</p>
          <Link
            href="/catalog"
            className="mt-4 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
          >
            Começar a assistir
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => {
            const pct = Math.min(
              100,
              Math.round((item.progressSeconds / Math.max(1, item.durationSeconds)) * 100)
            );
            return (
              <div
                key={item.episodeId}
                className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#12121a] p-4 sm:flex-row sm:items-center"
              >
                <Link
                  href={`/watch/${item.episodeId}`}
                  className="group relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-zinc-900 sm:w-52"
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={item.titleName}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                    <Play className="h-8 w-8 fill-white text-white" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                    <div className="h-full bg-orange-500" style={{ width: `${pct}%` }} />
                  </div>
                </Link>

                <div className="flex-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      item.titleType === "DONGHUA"
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "bg-orange-500/20 text-orange-300"
                    }`}
                  >
                    {MEDIA_TYPE_LABELS[item.titleType]}
                  </span>
                  <Link
                    href={`/watch/${item.episodeId}`}
                    className="mt-1 block text-base font-bold text-white hover:text-orange-400"
                  >
                    {item.titleName} — T{item.seasonNumber} Ep {item.episodeNumber}:{" "}
                    {item.episodeTitle}
                  </Link>
                  <p className="mt-1 text-xs text-zinc-400">
                    Progresso: {formatDuration(item.progressSeconds)} /{" "}
                    {formatDuration(item.durationSeconds)} ({pct}%) • Assistido em{" "}
                    {new Date(item.lastWatchedAt).toLocaleString("pt-BR")}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/watch/${item.episodeId}`}
                    className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-400"
                  >
                    Continuar
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(item.episodeId)}
                    className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                    title="Remover do histórico"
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
  );
}

export default function MyListPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-12 text-zinc-400">
          Carregando biblioteca...
        </div>
      }
    >
      <MyListContent />
    </Suspense>
  );
}
