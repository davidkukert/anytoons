"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Clapperboard,
  Cpu,
  Eye,
  Film,
  MessageSquare,
  Plus,
  Sparkles,
  Tv,
  Users,
} from "lucide-react";
import type { AdminStatsDTO } from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);

  useEffect(() => {
    apiFetch<AdminStatsDTO>("/api/admin/stats")
      .then(setStats)
      .catch(() => {});
  }, []);

  const cards = [
    {
      label: "Total de Títulos",
      value: stats?.titlesCount ?? 0,
      icon: Film,
      color: "text-white",
    },
    {
      label: "Animes",
      value: stats?.animesCount ?? 0,
      icon: Sparkles,
      color: "text-orange-400",
    },
    {
      label: "Donghuas",
      value: stats?.donghuasCount ?? 0,
      icon: Tv,
      color: "text-cyan-400",
    },
    {
      label: "Episódios Publicados",
      value: stats?.episodesCount ?? 0,
      icon: Clapperboard,
      color: "text-emerald-400",
    },
    {
      label: "Usuários Registrados",
      value: stats?.usersCount ?? 0,
      icon: Users,
      color: "text-violet-400",
    },
    {
      label: "Comentários",
      value: stats?.commentsCount ?? 0,
      icon: MessageSquare,
      color: "text-amber-400",
    },
    {
      label: "Visualizações Totais",
      value: stats?.totalViews ?? 0,
      icon: Eye,
      color: "text-sky-400",
    },
    {
      label: "Jobs FFmpeg Ativos",
      value: stats?.pendingJobsCount ?? 0,
      icon: Cpu,
      color: "text-cyan-300",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {card.label}
                </span>
                <Icon className={`h-5 w-5 ${card.color}`} />
              </div>
              <p className="mt-3 text-3xl font-black text-white">
                {card.value.toLocaleString("pt-BR")}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-orange-500/15 via-[#12121a] to-[#12121a] p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Gerenciar Catálogo de Animes e Donghuas
            </h2>
            <p className="mt-1 text-sm text-zinc-300">
              Cadastre títulos, temporadas, episódios e faça upload direto de mídia para
              MinIO/R2/S3.
            </p>
          </div>
          <Link
            href="/admin/titles"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:bg-orange-400"
          >
            <Plus className="h-4 w-4" />
            Gerenciar Títulos
          </Link>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-cyan-500/15 via-[#12121a] to-[#12121a] p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              Fila de Transcodificação HLS (FFmpeg)
            </h2>
            <p className="mt-1 text-sm text-zinc-300">
              Acompanhe em tempo real os vídeos convertidos para HLS adaptativo (1080p /
              720p / 480p).
            </p>
          </div>
          <Link
            href="/admin/jobs"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 hover:bg-cyan-400"
          >
            <Cpu className="h-4 w-4" />
            Abrir Fila
          </Link>
        </div>
      </div>
    </div>
  );
}
