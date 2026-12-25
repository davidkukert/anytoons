"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkCheck, CalendarDays, Clock, Play, Star } from "lucide-react";
import {
  MEDIA_TYPE_LABELS,
  WEEKDAYS,
  type ScheduleEntryDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";

export default function SchedulePage() {
  const { activeProfile } = useApp();
  const todayDay = new Date().getDay();

  const [selectedDay, setSelectedDay] = useState<number>(todayDay);
  const [typeFilter, setTypeFilter] = useState<"" | "ANIME" | "DONGHUA">("");
  const [entries, setEntries] = useState<ScheduleEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const q = typeFilter ? `?type=${typeFilter}` : "";
    apiFetch<{ entries: ScheduleEntryDTO[] }>(`/api/schedule${q}`, {
      profileId: activeProfile?.id,
    })
      .then((res) => {
        if (active) setEntries(res.entries);
      })
      .catch(() => {
        if (active) setEntries([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [typeFilter, activeProfile?.id]);

  const dayEntries = entries.filter((e) => e.dayOfWeek === selectedDay);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
            <CalendarDays className="h-3.5 w-3.5" />
            Simulcast Semanal
          </span>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white">
            Calendário de Lançamentos
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Acompanhe os dias e horários de novos episódios de Animes e Donghuas.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#12121a] p-1">
          {(
            [
              { value: "", label: "Todos" },
              { value: "ANIME", label: "Animes" },
              { value: "DONGHUA", label: "Donghuas" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTypeFilter(opt.value)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition sm:text-sm ${
                typeFilter === opt.value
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

      {/* Weekday tabs */}
      <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto pb-2">
        {WEEKDAYS.map((w) => {
          const count = entries.filter((e) => e.dayOfWeek === w.day).length;
          const isToday = w.day === todayDay;
          const active = selectedDay === w.day;
          return (
            <button
              key={w.day}
              type="button"
              onClick={() => setSelectedDay(w.day)}
              className={`flex shrink-0 flex-col items-start rounded-2xl border px-4 py-3 text-left transition ${
                active
                  ? "border-orange-500 bg-orange-500/15 text-white"
                  : "border-white/10 bg-[#12121a] text-zinc-300 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold">{w.label}</span>
                {isToday && (
                  <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950">
                    Hoje
                  </span>
                )}
              </div>
              <span className="mt-0.5 text-xs text-zinc-400">
                {count} lançamento{count === 1 ? "" : "s"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Day list */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : dayEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center">
          <p className="text-lg font-bold text-white">
            Nenhum lançamento agendado para{" "}
            {WEEKDAYS.find((w) => w.day === selectedDay)?.label}
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Explore outros dias da semana ou confira o catálogo completo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dayEntries.map((entry) => {
            const isDonghua = entry.title.type === "DONGHUA";
            return (
              <Link
                key={entry.id}
                href={`/title/${entry.title.slug}`}
                className="group flex gap-4 overflow-hidden rounded-2xl border border-white/10 bg-[#12121a] p-4 transition hover:-translate-y-0.5 hover:border-orange-500/40"
              >
                <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  <img
                    src={entry.title.posterUrl}
                    alt={entry.title.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-xs font-extrabold text-white">
                        <Clock className="h-3 w-3 text-orange-400" />
                        {entry.airTime}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          isDonghua
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-orange-500/20 text-orange-300"
                        }`}
                      >
                        {MEDIA_TYPE_LABELS[entry.title.type]}
                      </span>
                      {entry.nextEpisodeNumber && (
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                          Ep {entry.nextEpisodeNumber}
                        </span>
                      )}
                      {entry.inWatchlist && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <BookmarkCheck className="h-3 w-3" />
                          Na sua lista
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 line-clamp-1 text-lg font-extrabold text-white group-hover:text-orange-400">
                      {entry.title.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {entry.note || entry.title.studio || entry.title.country}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
                    <span className="flex items-center gap-1 font-bold text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      {entry.title.averageRating.toFixed(1)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-orange-400">
                      <Play className="h-3.5 w-3.5 fill-orange-400" />
                      Abrir título
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
