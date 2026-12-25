"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  MEDIA_JOB_STATUS_LABELS,
  MEDIA_JOB_STATUSES,
  type MediaJobDTO,
  type MediaJobStatus,
  type StorageStatusDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState<MediaJobDTO[]>([]);
  const [storage, setStorage] = useState<StorageStatusDTO | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadJobs = useCallback(async () => {
    const query = statusFilter ? `?status=${statusFilter}` : "";
    try {
      const [jobsRes, storageRes] = await Promise.all([
        apiFetch<{ jobs: MediaJobDTO[] }>(`/api/admin/media-jobs${query}`),
        apiFetch<StorageStatusDTO>("/api/admin/storage/status"),
      ]);
      setJobs(jobsRes.jobs);
      setStorage(storageRes);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    setLoading(true);
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadJobs();
    }, 3000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadJobs]);

  const handleRetry = async (id: string) => {
    await apiFetch(`/api/admin/media-jobs/${id}/retry`, { method: "POST" });
    await loadJobs();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/media-jobs/${id}`, { method: "DELETE" });
    await loadJobs();
  };

  const statusBadge = (status: MediaJobStatus) => {
    switch (status) {
      case "COMPLETED":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
      case "PROCESSING":
        return "bg-cyan-500/20 text-cyan-300 border-cyan-500/30";
      case "FAILED":
        return "bg-rose-500/20 text-rose-300 border-rose-500/30";
      case "PENDING":
      default:
        return "bg-amber-500/20 text-amber-300 border-amber-500/30";
    }
  };

  return (
    <div className="space-y-6">
      {/* Storage status banner */}
      {storage && (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 text-sm ${
            storage.configured
              ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
              : "border-amber-500/30 bg-amber-950/20 text-amber-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <HardDrive className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">
                {storage.configured
                  ? `Storage S3/MinIO conectado: bucket "${storage.bucket}"`
                  : "Storage S3/MinIO não configurado"}
              </p>
              <p className="text-xs opacity-80">
                Endpoint: {storage.endpoint} • URL pública: {storage.publicUrl}
              </p>
            </div>
          </div>

          <div className="text-xs opacity-80">
            Worker FFmpeg:{" "}
            <code className="rounded bg-black/40 px-2 py-0.5 text-white">
              bun run dev:worker
            </code>{" "}
            ou{" "}
            <code className="rounded bg-black/40 px-2 py-0.5 text-white">
              bun run infra:worker
            </code>
          </div>
        </div>
      )}

      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              statusFilter === ""
                ? "bg-orange-500 text-white"
                : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            Todos
          </button>
          {MEDIA_JOB_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === st
                  ? "bg-orange-500 text-white"
                  : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {MEDIA_JOB_STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
            Atualização automática (3s)
          </label>
          <button
            type="button"
            onClick={loadJobs}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
        </div>
      </div>

      {/* Jobs list */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white/5" />
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center">
          <Cpu className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-lg font-bold text-white">Nenhum job na fila</p>
          <p className="mt-1 text-sm text-zinc-400">
            Envie um vídeo bruto (.mp4 / .mkv) em qualquer título no painel para iniciar a
            transcodificação HLS multi-qualidade.
          </p>
          <Link
            href="/admin/titles"
            className="mt-4 inline-block rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white hover:bg-orange-400"
          >
            Ir para Animes &amp; Donghuas
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-2xl border border-white/10 bg-[#12121a] p-5"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge(
                        job.status
                      )}`}
                    >
                      {job.status === "PROCESSING" && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      {job.status === "COMPLETED" && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {job.status === "FAILED" && <AlertCircle className="h-3 w-3" />}
                      {job.status === "PENDING" && <Clock className="h-3 w-3" />}
                      {MEDIA_JOB_STATUS_LABELS[job.status]}
                    </span>
                    <span className="text-xs text-zinc-400">
                      Tentativa {job.attempts}/{job.maxAttempts}
                    </span>
                    <span className="text-xs text-zinc-500">
                      • {new Date(job.createdAt).toLocaleString("pt-BR")}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white">
                    <Link
                      href={`/admin/titles/${job.titleId}`}
                      className="hover:text-orange-400"
                    >
                      {job.titleName}
                    </Link>{" "}
                    — T{job.seasonNumber} Ep {job.episodeNumber}: {job.episodeTitle}
                  </h3>

                  <p className="text-xs text-zinc-400">
                    Etapa: <strong className="text-zinc-200">{job.currentStep}</strong> •
                    Arquivo: <code className="text-zinc-300">{job.rawStorageKey}</code>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {job.status === "COMPLETED" && (
                    <Link
                      href={`/watch/${job.episodeId}`}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      Assistir HLS
                    </Link>
                  )}
                  {(job.status === "FAILED" || job.status === "COMPLETED") && (
                    <button
                      type="button"
                      onClick={() => handleRetry(job.id)}
                      className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reprocessar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(job.id)}
                    className="rounded-xl border border-white/10 p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                    title="Remover registro do job"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
                  <span>Progresso</span>
                  <span className="font-bold text-white">{job.progressPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-300 ${
                      job.status === "FAILED"
                        ? "bg-rose-500"
                        : job.status === "COMPLETED"
                        ? "bg-emerald-400"
                        : "bg-cyan-400"
                    }`}
                    style={{ width: `${job.progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Generated renditions */}
              {job.outputMetadata?.renditions && job.outputMetadata.renditions.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-zinc-400">Qualidades geradas:</span>
                  {job.outputMetadata.renditions.map((r) => (
                    <span
                      key={r.name}
                      className="rounded bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-300"
                    >
                      {r.name} ({r.bitrateKbps} kbps)
                    </span>
                  ))}
                  {job.outputMetadata.segmentCount && (
                    <span className="text-zinc-500">
                      • {job.outputMetadata.segmentCount} arquivos HLS no storage
                    </span>
                  )}
                </div>
              )}

              {/* Error message */}
              {job.errorMessage && (
                <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
                  <strong>Erro:</strong> {job.errorMessage}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
