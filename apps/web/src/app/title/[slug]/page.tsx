"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Play,
  Star,
} from "lucide-react";
import {
  formatDuration,
  MEDIA_TYPE_LABELS,
  TITLE_STATUS_LABELS,
  WATCHLIST_STATUS_LABELS,
  WATCHLIST_STATUSES,
  type TitleDetailDTO,
  type TitleRatingDTO,
  type TitleSummaryDTO,
  type WatchlistStatus,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";
import { TitleCard } from "@/components/title-card";

export default function TitleDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, activeProfile } = useApp();

  const [title, setTitle] = useState<TitleDetailDTO | null>(null);
  const [related, setRelated] = useState<TitleSummaryDTO[]>([]);
  const [ratings, setRatings] = useState<TitleRatingDTO[]>([]);
  const [selectedSeasonIndex, setSelectedSeasonIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [watchlistBusy, setWatchlistBusy] = useState(false);

  const [myScore, setMyScore] = useState(5);
  const [myReview, setMyReview] = useState("");
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingFeedback, setRatingFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    let active = true;
    setLoading(true);
    apiFetch<TitleDetailDTO>(`/api/catalog/titles/${params.slug}`, {
      profileId: activeProfile?.id,
    })
      .then((data) => {
        if (!active) return;
        setTitle(data);
        if (data.userRating) {
          setMyScore(data.userRating.score);
          setMyReview(data.userRating.review ?? "");
        }
        return Promise.all([
          apiFetch<{ ratings: TitleRatingDTO[] }>(
            `/api/community/titles/${data.id}/ratings`
          ),
          apiFetch<{ items: TitleSummaryDTO[] }>(
            `/api/catalog/titles/${params.slug}/related`,
            { profileId: activeProfile?.id }
          ),
        ]);
      })
      .then((pair) => {
        if (active && pair) {
          setRatings(pair[0].ratings);
          setRelated(pair[1].items);
        }
      })
      .catch(() => {
        if (active) setTitle(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params?.slug, activeProfile?.id]);

  const toggleWatchlist = async () => {
    if (!title) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    setWatchlistBusy(true);
    try {
      if (title.inWatchlist) {
        await apiFetch(`/api/watchlist/${title.id}`, { method: "DELETE" });
        setTitle({ ...title, inWatchlist: false, watchlistStatus: null });
      } else {
        await apiFetch(`/api/watchlist/${title.id}`, {
          method: "POST",
          body: JSON.stringify({ listStatus: "PLAN_TO_WATCH" }),
        });
        setTitle({ ...title, inWatchlist: true, watchlistStatus: "PLAN_TO_WATCH" });
      }
    } finally {
      setWatchlistBusy(false);
    }
  };

  const changeWatchlistStatus = async (listStatus: WatchlistStatus) => {
    if (!title) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    setWatchlistBusy(true);
    try {
      await apiFetch(`/api/watchlist/${title.id}`, {
        method: "PATCH",
        body: JSON.stringify({ listStatus }),
      });
      setTitle({ ...title, inWatchlist: true, watchlistStatus: listStatus });
    } finally {
      setWatchlistBusy(false);
    }
  };

  const submitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    setRatingBusy(true);
    setRatingFeedback(null);
    try {
      const res = await apiFetch<{
        averageRating: number;
        ratingsCount: number;
      }>(`/api/community/titles/${title.id}/ratings`, {
        method: "POST",
        body: JSON.stringify({ score: myScore, review: myReview }),
      });
      setTitle({
        ...title,
        averageRating: res.averageRating,
        ratingsCount: res.ratingsCount,
        userRating: { score: myScore, review: myReview || null },
      });
      const updatedRatings = await apiFetch<{ ratings: TitleRatingDTO[] }>(
        `/api/community/titles/${title.id}/ratings`
      );
      setRatings(updatedRatings.ratings);
      setRatingFeedback("Avaliação salva com sucesso!");
    } catch (err) {
      setRatingFeedback(
        err instanceof Error ? err.message : "Erro ao enviar avaliação."
      );
    } finally {
      setRatingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[380px] animate-pulse rounded-3xl bg-white/5" />
        <div className="h-48 animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (!title) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-white">Título não encontrado</h1>
        <Link
          href="/catalog"
          className="mt-4 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const currentSeason = title.seasons[selectedSeasonIndex] ?? title.seasons[0];
  const firstEpisode = title.seasons[0]?.episodes[0];
  const primaryWatchHref = title.resumeEpisode
    ? `/watch/${title.resumeEpisode.episodeId}`
    : firstEpisode
    ? `/watch/${firstEpisode.id}`
    : null;

  const isDonghua = title.type === "DONGHUA";

  return (
    <div className="pb-16">
      {/* Hero backdrop */}
      <div className="relative min-h-[460px] w-full overflow-hidden">
        <img
          src={title.bannerUrl}
          alt={title.title}
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-[#09090d]/85 to-[#09090d]/40" />

        <div className="relative mx-auto flex max-w-[1440px] flex-col gap-8 px-4 pb-10 pt-14 sm:px-6 md:flex-row lg:px-8">
          {/* Poster */}
          <div className="mx-auto w-52 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl md:mx-0 md:w-64">
            <img
              src={title.posterUrl}
              alt={title.title}
              className="aspect-[2/3] w-full object-cover"
            />
          </div>

          {/* Info */}
          <div className="flex flex-1 flex-col justify-end space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                  isDonghua
                    ? "bg-cyan-500 text-slate-950"
                    : "bg-orange-500 text-white"
                }`}
              >
                {MEDIA_TYPE_LABELS[title.type]}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200">
                {TITLE_STATUS_LABELS[title.status]}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-zinc-200">
                {title.ageRating}+
              </span>
              <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-400">
                <Star className="h-3.5 w-3.5 fill-amber-400" />
                {title.averageRating.toFixed(1)} ({title.ratingsCount} avaliações)
              </span>
            </div>

            <div>
              <h1 className="text-3xl font-black text-white sm:text-5xl">
                {title.title}
              </h1>
              {title.originalTitle && (
                <p className="mt-1 text-base text-zinc-400">{title.originalTitle}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300 sm:text-sm">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-zinc-400" />
                {title.releaseYear}
              </span>
              {title.studio && (
                <span className="flex items-center gap-1.5">
                  <Film className="h-4 w-4 text-zinc-400" />
                  {title.studio}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-zinc-400" />
                {title.viewsCount.toLocaleString("pt-BR")} visualizações
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {title.genres.map((g) => (
                <Link
                  key={g.id}
                  href={`/catalog?genre=${g.slug}`}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-white/15"
                >
                  {g.name}
                </Link>
              ))}
            </div>

            <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
              {title.synopsis}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {primaryWatchHref && (
                <Link
                  href={primaryWatchHref}
                  className="flex items-center gap-2 rounded-full bg-orange-500 px-7 py-3 text-sm font-bold text-white shadow-xl shadow-orange-500/30 transition hover:bg-orange-400"
                >
                  <Play className="h-4 w-4 fill-white" />
                  {title.resumeEpisode
                    ? `Continuar T${title.resumeEpisode.seasonNumber} Ep ${title.resumeEpisode.episodeNumber}`
                    : "Assistir Ep 1"}
                </Link>
              )}

              <button
                type="button"
                disabled={watchlistBusy}
                onClick={toggleWatchlist}
                className={`flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition ${
                  title.inWatchlist
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                    : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                {title.inWatchlist ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    Na Minha Lista
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    Minha Lista
                  </>
                )}
              </button>

              {title.inWatchlist && (
                <select
                  disabled={watchlistBusy}
                  value={title.watchlistStatus ?? "PLAN_TO_WATCH"}
                  onChange={(e) =>
                    changeWatchlistStatus(e.target.value as WatchlistStatus)
                  }
                  className="rounded-full border border-white/20 bg-[#14141e] px-4 py-3 text-xs font-bold text-zinc-200 outline-none focus:border-orange-500"
                >
                  {WATCHLIST_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {WATCHLIST_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Seasons & Episodes */}
      <section className="mx-auto mt-6 max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h2 className="text-2xl font-extrabold text-white">Episódios</h2>
          {title.seasons.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {title.seasons.map((season, idx) => (
                <button
                  key={season.id}
                  type="button"
                  onClick={() => setSelectedSeasonIndex(idx)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    selectedSeasonIndex === idx
                      ? "bg-orange-500 text-white"
                      : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  T{season.seasonNumber}: {season.name} ({season.episodes.length})
                </button>
              ))}
            </div>
          )}
        </div>

        {currentSeason && currentSeason.episodes.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {currentSeason.episodes.map((ep) => {
              const pct = ep.progressSeconds
                ? Math.min(
                    100,
                    Math.round((ep.progressSeconds / Math.max(1, ep.durationSeconds)) * 100)
                  )
                : 0;
              return (
                <Link
                  key={ep.id}
                  href={`/watch/${ep.id}`}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#12121a] transition hover:-translate-y-0.5 hover:border-orange-500/50"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                    <img
                      src={ep.thumbnailUrl || title.bannerUrl}
                      alt={ep.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />

                    <div className="absolute left-3 top-3 rounded-md bg-black/75 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-sm">
                      EP {ep.episodeNumber}
                    </div>

                    {ep.completed && (
                      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                        <CheckCircle2 className="h-3 w-3" />
                        Assistido
                      </div>
                    )}

                    <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg">
                        <Play className="ml-0.5 h-5 w-5 fill-white" />
                      </div>
                    </div>

                    <div className="absolute bottom-2 right-3 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-zinc-200">
                      <Clock className="h-3 w-3" />
                      {formatDuration(ep.durationSeconds)}
                    </div>

                    {pct > 0 && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div
                          className="h-full bg-orange-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="line-clamp-1 font-bold text-white group-hover:text-orange-400">
                      {ep.episodeNumber}. {ep.title}
                    </h3>
                    {ep.synopsis && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        {ep.synopsis}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-zinc-400">
            Nenhum episódio cadastrado nesta temporada ainda.
          </p>
        )}
      </section>

      {/* Community Ratings & Reviews */}
      <section className="mx-auto mt-14 max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <h2 className="mb-6 text-2xl font-extrabold text-white">
          Avaliações da Comunidade
        </h2>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Submit rating form */}
          <form
            onSubmit={submitRating}
            className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
          >
            <h3 className="text-base font-bold text-white">Sua avaliação</h3>
            <p className="mt-1 text-xs text-zinc-400">
              Dê uma nota de 1 a 5 estrelas para este{" "}
              {MEDIA_TYPE_LABELS[title.type].toLowerCase()}.
            </p>

            <div className="my-4 flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setMyScore(star)}
                  className="transition-transform hover:scale-110"
                  aria-label={`${star} estrelas`}
                >
                  <Star
                    className={`h-7 w-7 ${
                      star <= myScore
                        ? "fill-amber-400 text-amber-400"
                        : "text-zinc-600"
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-bold text-amber-400">
                {myScore}/5
              </span>
            </div>

            <textarea
              rows={3}
              value={myReview}
              onChange={(e) => setMyReview(e.target.value)}
              placeholder="Escreva o que achou da história, animação ou trilha sonora (opcional)..."
              className="w-full rounded-xl border border-white/10 bg-[#09090d] p-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
            />

            {ratingFeedback && (
              <p className="mt-2 text-xs font-medium text-emerald-400">
                {ratingFeedback}
              </p>
            )}

            <button
              type="submit"
              disabled={ratingBusy}
              className="mt-4 w-full rounded-xl bg-orange-500 py-2.5 text-sm font-bold text-white transition hover:bg-orange-400 disabled:opacity-50"
            >
              {ratingBusy
                ? "Salvando..."
                : user
                ? "Publicar avaliação"
                : "Faça login para avaliar"}
            </button>
          </form>

          {/* Existing reviews */}
          <div className="space-y-3 lg:col-span-2">
            {ratings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-zinc-400">
                Seja o primeiro a avaliar este título!
              </div>
            ) : (
              ratings.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-white/10 bg-[#12121a] p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={r.profile.avatarUrl}
                        alt={r.profile.name}
                        className="h-9 w-9 rounded-full"
                      />
                      <div>
                        <p className="text-sm font-bold text-white">
                          {r.profile.name}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {new Date(r.createdAt).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      {r.score}.0
                    </div>
                  </div>
                  {r.review && (
                    <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                      {r.review}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>
      {/* Related / Similar Titles */}
      {related.length > 0 && (
        <section className="mx-auto mt-14 max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex items-center gap-3">
            <div className="h-7 w-1.5 rounded-full bg-cyan-400" />
            <h2 className="text-2xl font-extrabold text-white">Títulos Similares</h2>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {related.map((item) => (
              <TitleCard key={item.id} title={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
