"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import {
  MEDIA_TYPE_LABELS,
  TITLE_STATUS_LABELS,
  type TitleSummaryDTO,
} from "@anytoons/shared";

interface HeroBannerProps {
  titles: TitleSummaryDTO[];
}

export function HeroBanner({ titles }: HeroBannerProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (titles.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % titles.length);
    }, 7500);
    return () => clearInterval(timer);
  }, [titles.length]);

  if (titles.length === 0) return null;

  const current = titles[index % titles.length];
  const isDonghua = current.type === "DONGHUA";
  const watchHref = current.firstEpisodeId
    ? `/watch/${current.firstEpisodeId}`
    : `/title/${current.slug}`;

  return (
    <section className="relative h-[540px] w-full overflow-hidden sm:h-[600px] lg:h-[640px]">
      {/* Background image */}
      <img
        key={current.id}
        src={current.bannerUrl}
        alt={current.title}
        className="absolute inset-0 h-full w-full object-cover transition-all duration-700"
      />

      {/* Cinematic gradients */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#09090d] via-[#09090d]/80 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-[#09090d]/40" />

      <div className="relative mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 pb-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-4">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                isDonghua
                  ? "bg-cyan-500 text-slate-950"
                  : "bg-orange-500 text-white"
              }`}
            >
              {MEDIA_TYPE_LABELS[current.type]} em destaque
            </span>
            <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md">
              {TITLE_STATUS_LABELS[current.status]}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold text-amber-400 backdrop-blur-md">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              {current.averageRating.toFixed(1)}
            </span>
            <span className="text-xs font-semibold text-zinc-300">
              {current.releaseYear} • {current.ageRating}+
            </span>
          </div>

          {/* Title */}
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-lg sm:text-5xl">
              {current.title}
            </h1>
            {current.originalTitle && (
              <p className="mt-1 text-sm font-medium text-zinc-300/90">
                {current.originalTitle} {current.studio ? `• ${current.studio}` : ""}
              </p>
            )}
          </div>

          {/* Genres */}
          <div className="flex flex-wrap gap-2">
            {current.genres.map((g) => (
              <Link
                key={g.id}
                href={`/catalog?genre=${g.slug}`}
                className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200 backdrop-blur-sm transition hover:bg-white/20"
              >
                {g.name}
              </Link>
            ))}
          </div>

          {/* Synopsis */}
          <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-zinc-200 sm:text-base">
            {current.synopsis}
          </p>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={watchHref}
              className="flex items-center gap-2 rounded-full bg-orange-500 px-6 py-3 text-sm font-bold text-white shadow-xl shadow-orange-500/30 transition hover:bg-orange-400"
            >
              <Play className="h-4 w-4 fill-white" />
              Assistir agora
            </Link>
            <Link
              href={`/title/${current.slug}`}
              className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <Info className="h-4 w-4" />
              Mais detalhes
            </Link>
          </div>
        </div>

        {/* Carousel controls */}
        {titles.length > 1 && (
          <div className="mt-8 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {titles.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Ver destaque ${t.title}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index
                      ? "w-10 bg-orange-500"
                      : "w-3 bg-white/30 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setIndex((prev) => (prev - 1 + titles.length) % titles.length)
                }
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur-md transition hover:bg-white/15"
                aria-label="Anterior"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % titles.length)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur-md transition hover:bg-white/15"
                aria-label="Próximo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
