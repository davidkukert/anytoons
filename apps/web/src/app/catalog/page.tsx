"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import {
  TITLE_STATUS_LABELS,
  TITLE_STATUSES,
  type CatalogResponseDTO,
  type GenreDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";
import { TitleCard } from "@/components/title-card";

function CatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeProfile } = useApp();

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [type, setType] = useState(searchParams.get("type") ?? "");
  const [genre, setGenre] = useState(searchParams.get("genre") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [year, setYear] = useState(searchParams.get("year") ?? "");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "popular");
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1));

  const [genres, setGenres] = useState<GenreDTO[]>([]);
  const [result, setResult] = useState<CatalogResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
    setType(searchParams.get("type") ?? "");
    setGenre(searchParams.get("genre") ?? "");
    setStatus(searchParams.get("status") ?? "");
    setYear(searchParams.get("year") ?? "");
    setSort(searchParams.get("sort") ?? "popular");
    setPage(Number(searchParams.get("page") ?? 1));
  }, [searchParams]);

  useEffect(() => {
    apiFetch<{ genres: GenreDTO[] }>("/api/catalog/genres")
      .then((d) => setGenres(d.genres))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (type) params.set("type", type);
    if (genre) params.set("genre", genre);
    if (status) params.set("status", status);
    if (year) params.set("year", year);
    if (sort) params.set("sort", sort);
    params.set("page", String(page));
    params.set("pageSize", "20");

    let active = true;
    setLoading(true);
    apiFetch<CatalogResponseDTO>(`/api/catalog/titles?${params.toString()}`, {
      profileId: activeProfile?.id,
    })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active)
          setResult({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, type, genre, status, year, sort, page, activeProfile?.id]);

  const updateFilters = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v) next.set(k, v);
      else next.delete(k);
    });
    if (!("page" in updates)) {
      next.delete("page");
    }
    router.push(`/catalog?${next.toString()}`);
  };

  const clearAll = () => {
    setQ("");
    router.push("/catalog");
  };

  const years = Array.from({ length: 15 }, (_, idx) => String(2026 - idx));
  const hasFilters = Boolean(q || type || genre || status || year);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            Explorar Catálogo
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Descubra Animes e Donghuas filtrando por gênero, status, ano ou popularidade.
          </p>
        </div>

        {/* Type segmented control */}
        <div className="inline-flex rounded-xl border border-white/10 bg-[#12121a] p-1">
          {[
            { value: "", label: "Todos" },
            { value: "ANIME", label: "Animes" },
            { value: "DONGHUA", label: "Donghuas" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateFilters({ type: opt.value })}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition sm:text-sm ${
                type === opt.value
                  ? opt.value === "DONGHUA"
                    ? "bg-cyan-500 text-slate-950"
                    : "bg-orange-500 text-white"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters bar */}
      <div className="mb-8 rounded-2xl border border-white/10 bg-[#12121a] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {/* Search input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateFilters({ q });
            }}
            className="relative lg:col-span-2"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Título, título original, estúdio..."
              className="w-full rounded-xl border border-white/10 bg-[#09090d] py-2.5 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
            />
          </form>

          {/* Genre */}
          <select
            value={genre}
            onChange={(e) => updateFilters({ genre: e.target.value })}
            className="rounded-xl border border-white/10 bg-[#09090d] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-orange-500"
          >
            <option value="">Todos os gêneros</option>
            {genres.map((g) => (
              <option key={g.id} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>

          {/* Status */}
          <select
            value={status}
            onChange={(e) => updateFilters({ status: e.target.value })}
            className="rounded-xl border border-white/10 bg-[#09090d] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-orange-500"
          >
            <option value="">Todos os status</option>
            {TITLE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {TITLE_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          {/* Year */}
          <select
            value={year}
            onChange={(e) => updateFilters({ year: e.target.value })}
            className="rounded-xl border border-white/10 bg-[#09090d] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-orange-500"
          >
            <option value="">Qualquer ano</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => updateFilters({ sort: e.target.value })}
            className="rounded-xl border border-white/10 bg-[#09090d] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-orange-500"
          >
            <option value="popular">Mais populares</option>
            <option value="rating">Melhor avaliados</option>
            <option value="newest">Mais recentes</option>
            <option value="title">Ordem alfabética (A-Z)</option>
          </select>
        </div>

        {hasFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-orange-400" />
              {result?.total ?? 0} resultado(s) encontrados
            </span>
            <button
              type="button"
              onClick={clearAll}
              className="flex items-center gap-1 font-semibold text-orange-400 hover:text-orange-300"
            >
              <X className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          </div>
        )}
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : result && result.items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {result.items.map((item) => (
              <TitleCard key={item.id} title={item} />
            ))}
          </div>

          {result.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateFilters({ page: String(page - 1) })}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="px-3 text-sm text-zinc-400">
                Página {result.page} de {result.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= result.totalPages}
                onClick={() => updateFilters({ page: String(page + 1) })}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <Filter className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-lg font-bold text-white">Nenhum título encontrado</p>
          <p className="mt-1 text-sm text-zinc-400">
            Tente ajustar os filtros ou pesquisar por outro nome.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="mt-4 rounded-full bg-orange-500 px-5 py-2 text-sm font-bold text-white hover:bg-orange-400"
          >
            Resetar filtros
          </button>
        </div>
      )}
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-12">
          <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
