"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  Loader2,
  Search,
  Star,
} from "lucide-react";
import {
  MEDIA_TYPE_LABELS,
  TITLE_STATUS_LABELS,
  type AniListSearchResultDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export default function AdminAniListImportPage() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"" | "ANIME" | "DONGHUA">("DONGHUA");
  const [results, setResults] = useState<AniListSearchResultDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const runSearch = useCallback(
    async (searchText: string, mediaType: "" | "ANIME" | "DONGHUA") => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (searchText.trim()) params.set("q", searchText.trim());
        if (mediaType) params.set("type", mediaType);
        const res = await apiFetch<{ results: AniListSearchResultDTO[] }>(
          `/api/admin/anilist/search?${params.toString()}`
        );
        setResults(res.results);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Erro ao buscar na AniList API."
        );
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    runSearch("", type);
  }, [type, runSearch]);

  const handleImport = async (item: AniListSearchResultDTO) => {
    setImportingId(item.anilistId);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        title: { id: string; title: string };
        alreadyExisted: boolean;
      }>("/api/admin/anilist/import", {
        method: "POST",
        body: JSON.stringify({ anilistId: item.anilistId }),
      });

      setResults((prev) =>
        prev.map((r) =>
          r.anilistId === item.anilistId
            ? { ...r, alreadyImported: true, existingTitleId: res.title.id }
            : r
        )
      );
      setFeedback(
        `"${res.title.title}" importado com gêneros e Temporada 1 prontos!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar título.");
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Importação 1-Clique via AniList
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Busque Animes (Japão) ou Donghuas (China) direto da AniList GraphQL API e
            importe capa, banner, sinopse, estúdio, gêneros e Temporada 1 automaticamente.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#12121a] p-1">
          {(
            [
              { value: "DONGHUA", label: "Donghuas (CN)" },
              { value: "ANIME", label: "Animes (JP)" },
              { value: "", label: "Todos" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setType(opt.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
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

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query, type);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex: Lord of the Mysteries, Perfect World, One Piece, Dandadan..."
            className="w-full rounded-xl border border-white/10 bg-[#12121a] py-3 pl-10 pr-4 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Buscar
        </button>
      </form>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 text-xs font-medium text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs font-medium text-rose-200">
          {error}
        </div>
      )}

      {/* Results grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {results.map((item) => {
            const isImporting = importingId === item.anilistId;
            return (
              <div
                key={item.anilistId}
                className="flex gap-4 overflow-hidden rounded-2xl border border-white/10 bg-[#12121a] p-4"
              >
                <img
                  src={item.posterUrl}
                  alt={item.title}
                  className="aspect-[2/3] w-28 shrink-0 rounded-xl object-cover"
                />

                <div className="flex flex-1 flex-col justify-between overflow-hidden">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          item.type === "DONGHUA"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-orange-500/20 text-orange-300"
                        }`}
                      >
                        {MEDIA_TYPE_LABELS[item.type]} ({item.country})
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-zinc-300">
                        {TITLE_STATUS_LABELS[item.status]} • {item.releaseYear}
                      </span>
                      {item.averageScore && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400" />
                          {item.averageScore.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 line-clamp-1 text-base font-extrabold text-white">
                      {item.title}
                    </h3>
                    {item.originalTitle && (
                      <p className="line-clamp-1 text-xs text-zinc-500">
                        {item.originalTitle} {item.studio ? `• ${item.studio}` : ""}
                      </p>
                    )}
                    <p className="mt-1.5 line-clamp-2 text-xs text-zinc-400">
                      {item.synopsis}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-zinc-500">
                      {item.genres.slice(0, 3).join(" • ")}
                    </span>

                    {item.alreadyImported && item.existingTitleId ? (
                      <Link
                        href={`/admin/titles/${item.existingTitleId}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Gerenciar
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={isImporting}
                        onClick={() => handleImport(item)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-orange-400 disabled:opacity-50"
                      >
                        {isImporting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <DownloadCloud className="h-3.5 w-3.5" />
                        )}
                        {isImporting ? "Importando..." : "Importar 1-Clique"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
