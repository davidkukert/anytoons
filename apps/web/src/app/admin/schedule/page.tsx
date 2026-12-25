"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock, Plus, Trash2 } from "lucide-react";
import {
  MEDIA_TYPE_LABELS,
  WEEKDAYS,
  type ScheduleEntryDTO,
  type TitleSummaryDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export default function AdminSchedulePage() {
  const [entries, setEntries] = useState<ScheduleEntryDTO[]>([]);
  const [titles, setTitles] = useState<TitleSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [titleId, setTitleId] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [airTime, setAirTime] = useState("11:00");
  const [nextEpisodeNumber, setNextEpisodeNumber] = useState<string>("");
  const [note, setNote] = useState("Simulcast semanal");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [schedRes, titlesRes] = await Promise.all([
        apiFetch<{ entries: ScheduleEntryDTO[] }>("/api/admin/schedule"),
        apiFetch<{ titles: TitleSummaryDTO[] }>("/api/admin/titles"),
      ]);
      setEntries(schedRes.entries);
      setTitles(titlesRes.titles);
      if (titlesRes.titles.length > 0) {
        setTitleId((prev) => prev || titlesRes.titles[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleId) return;
    setSaving(true);
    try {
      await apiFetch("/api/admin/schedule", {
        method: "POST",
        body: JSON.stringify({
          titleId,
          dayOfWeek: Number(dayOfWeek),
          airTime,
          nextEpisodeNumber: nextEpisodeNumber ? Number(nextEpisodeNumber) : null,
          note: note || undefined,
        }),
      });
      setNextEpisodeNumber("");
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/schedule/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Gerenciar Calendário Simulcast
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Defina em quais dias e horários os episódios entram no ar na página pública{" "}
            <Link href="/schedule" className="text-orange-400 hover:underline">
              /schedule
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Add Entry Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
      >
        <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
          <Plus className="h-4 w-4 text-orange-400" />
          Agendar Lançamento Semanal
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs text-zinc-400">Título *</label>
            <select
              required
              value={titleId}
              onChange={(e) => setTitleId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
            >
              {titles.map((t) => (
                <option key={t.id} value={t.id}>
                  [{MEDIA_TYPE_LABELS[t.type]}] {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Dia da semana</label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
            >
              {WEEKDAYS.map((w) => (
                <option key={w.day} value={w.day}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Horário</label>
            <input
              type="time"
              required
              value={airTime}
              onChange={(e) => setAirTime(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Próximo Ep</label>
            <input
              type="number"
              min={1}
              value={nextEpisodeNumber}
              onChange={(e) => setNextEpisodeNumber(e.target.value)}
              placeholder="Ex: 12"
              className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block text-xs text-zinc-400">Nota / Etiqueta</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Simulcast China, Episódio duplo..."
              className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Adicionar"}
            </button>
          </div>
        </div>
      </form>

      {/* Schedule grouped by weekday */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white/5" />
      ) : (
        <div className="space-y-4">
          {WEEKDAYS.map((w) => {
            const list = entries.filter((e) => e.dayOfWeek === w.day);
            if (list.length === 0) return null;
            return (
              <div
                key={w.day}
                className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
              >
                <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-white">
                  <CalendarDays className="h-4 w-4 text-orange-400" />
                  {w.label}
                </h3>
                <div className="space-y-2">
                  {list.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#09090d] p-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={item.title.posterUrl}
                          alt={item.title.title}
                          className="h-12 w-9 rounded object-cover"
                        />
                        <div>
                          <p className="font-bold text-white">{item.title.title}</p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                            <span className="inline-flex items-center gap-1 text-orange-300">
                              <Clock className="h-3 w-3" />
                              {item.airTime}
                            </span>
                            {item.nextEpisodeNumber && (
                              <span>• Ep {item.nextEpisodeNumber}</span>
                            )}
                            {item.note && <span>• {item.note}</span>}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                        title="Remover do calendário"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
