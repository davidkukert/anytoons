"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Layers, Plus, Trash2, X } from "lucide-react";
import {
  AGE_RATINGS,
  MEDIA_TYPE_LABELS,
  TITLE_STATUS_LABELS,
  TITLE_STATUSES,
  type GenreDTO,
  type MediaType,
  type TitleStatus,
  type TitleSummaryDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export default function AdminTitlesPage() {
  const [titles, setTitles] = useState<TitleSummaryDTO[]>([]);
  const [genres, setGenres] = useState<GenreDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [originalTitle, setOriginalTitle] = useState("");
  const [type, setType] = useState<MediaType>("DONGHUA");
  const [status, setStatus] = useState<TitleStatus>("ONGOING");
  const [releaseYear, setReleaseYear] = useState(2025);
  const [studio, setStudio] = useState("");
  const [ageRating, setAgeRating] = useState("14");
  const [posterUrl, setPosterUrl] = useState(
    "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80"
  );
  const [bannerUrl, setBannerUrl] = useState(
    "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80"
  );
  const [synopsis, setSynopsis] = useState("");
  const [featured, setFeatured] = useState(false);
  const [selectedGenreIds, setSelectedGenreIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, gRes] = await Promise.all([
        apiFetch<{ titles: TitleSummaryDTO[] }>("/api/admin/titles"),
        apiFetch<{ genres: GenreDTO[] }>("/api/catalog/genres"),
      ]);
      setTitles(tRes.titles);
      setGenres(gRes.genres);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleGenre = (id: string) => {
    setSelectedGenreIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/api/admin/titles", {
        method: "POST",
        body: JSON.stringify({
          title,
          originalTitle: originalTitle || undefined,
          type,
          status,
          releaseYear: Number(releaseYear),
          studio: studio || undefined,
          country: type === "DONGHUA" ? "CN" : "JP",
          ageRating,
          posterUrl,
          bannerUrl,
          synopsis,
          featured,
          genreIds: selectedGenreIds,
        }),
      });
      setTitle("");
      setOriginalTitle("");
      setStudio("");
      setSynopsis("");
      setSelectedGenreIds([]);
      setFeatured(false);
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar título.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Excluir "${name}" e todos os seus episódios?`)) return;
    await apiFetch(`/api/admin/titles/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold text-white">
          Títulos Cadastrados ({titles.length})
        </h2>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-400"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Fechar formulário" : "Novo Anime / Donghua"}
        </button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-orange-500/30 bg-[#12121a] p-6"
        >
          <h3 className="mb-4 text-lg font-bold text-white">Cadastrar Novo Título</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Título *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Lord of the Mysteries"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Título Original (JP / CN)
              </label>
              <input
                type="text"
                value={originalTitle}
                onChange={(e) => setOriginalTitle(e.target.value)}
                placeholder="Ex: 诡秘之主"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Tipo *
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as MediaType)}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              >
                <option value="ANIME">Anime (JP)</option>
                <option value="DONGHUA">Donghua (CN)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TitleStatus)}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              >
                {TITLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {TITLE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Ano de Lançamento *
              </label>
              <input
                type="number"
                required
                min={1960}
                max={2035}
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Estúdio
              </label>
              <input
                type="text"
                value={studio}
                onChange={(e) => setStudio(e.target.value)}
                placeholder="Ex: B.CMAY Pictures / MAPPA"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                Classificação Etária
              </label>
              <select
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              >
                {AGE_RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}+
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                URL do Poster *
              </label>
              <input
                type="url"
                required
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">
                URL do Banner *
              </label>
              <input
                type="url"
                required
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-xs font-semibold text-zinc-400">
              Sinopse *
            </label>
            <textarea
              rows={3}
              required
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Descreva a história..."
              className="w-full rounded-xl border border-white/10 bg-[#09090d] p-3 text-sm text-white outline-none focus:border-orange-500"
            />
          </div>

          <div className="mt-4">
            <label className="mb-2 block text-xs font-semibold text-zinc-400">
              Gêneros
            </label>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => {
                const selected = selectedGenreIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGenre(g.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      selected
                        ? "bg-orange-500 text-white"
                        : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
            Exibir no carrossel de destaque da Home
          </label>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-400">{error}</p>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50"
            >
              {saving ? "Criando..." : "Salvar Título"}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white/5" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12121a]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3">Título</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Ano</th>
                <th className="px-4 py-3">Episódios</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {titles.map((t) => (
                <tr key={t.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={t.posterUrl}
                        alt={t.title}
                        className="h-12 w-9 rounded object-cover"
                      />
                      <div>
                        <p className="font-bold text-white">{t.title}</p>
                        <p className="text-xs text-zinc-500">{t.studio || t.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                        t.type === "DONGHUA"
                          ? "bg-cyan-500/20 text-cyan-300"
                          : "bg-orange-500/20 text-orange-300"
                      }`}
                    >
                      {MEDIA_TYPE_LABELS[t.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">
                    {TITLE_STATUS_LABELS[t.status]}
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{t.releaseYear}</td>
                  <td className="px-4 py-3 text-zinc-300">{t.episodesCount ?? 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/titles/${t.id}`}
                        className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-500"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Temporadas &amp; Eps
                      </Link>
                      <Link
                        href={`/title/${t.slug}`}
                        className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:text-white"
                        title="Ver página pública"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(t.id, t.title)}
                        className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                        title="Excluir título"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
