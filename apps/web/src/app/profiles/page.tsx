"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Trash2, Users } from "lucide-react";
import {
  MAX_PROFILES_PER_ACCOUNT,
  PROFILE_AVATARS,
  type ProfileDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";

export default function ProfilesPage() {
  const router = useRouter();
  const { user, isAuthLoading, profiles, activeProfile, selectProfile, refreshProfiles } =
    useApp();

  const [manageMode, setManageMode] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ProfileDTO | null>(null);

  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string>(PROFILE_AVATARS[0].url);
  const [isKids, setIsKids] = useState(false);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-zinc-400">
        Carregando perfis...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <Users className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
        <h1 className="text-2xl font-bold text-white">Entre para escolher seu perfil</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Cada perfil mantém seu próprio histórico, Minha Lista e preferências.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Fazer login
        </Link>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setAvatarUrl(PROFILE_AVATARS[profiles.length % PROFILE_AVATARS.length].url);
    setIsKids(false);
    setAutoplayNext(true);
    setError(null);
    setCreating(true);
  };

  const openEditModal = (p: ProfileDTO) => {
    setEditing(p);
    setName(p.name);
    setAvatarUrl(p.avatarUrl);
    setIsKids(p.isKids);
    setAutoplayNext(p.autoplayNext);
    setError(null);
    setCreating(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await apiFetch(`/api/profiles/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, avatarUrl, isKids, autoplayNext }),
        });
      } else {
        await apiFetch("/api/profiles", {
          method: "POST",
          body: JSON.stringify({ name, avatarUrl, isKids, autoplayNext }),
        });
      }
      await refreshProfiles();
      setCreating(false);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar perfil.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/api/profiles/${id}`, { method: "DELETE" });
      await refreshProfiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir perfil.");
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-4xl flex-col items-center justify-center px-4 py-14">
      <h1 className="text-center text-3xl font-black text-white sm:text-5xl">
        {manageMode ? "Gerenciar Perfis" : "Quem está assistindo?"}
      </h1>
      <p className="mt-2 text-center text-sm text-zinc-400">
        Cada perfil possui Minha Lista, histórico e progresso de episódios independentes.
      </p>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-center gap-6">
        {profiles.map((p) => {
          const isActive = activeProfile?.id === p.id;
          return (
            <div key={p.id} className="group flex flex-col items-center gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (manageMode) {
                      openEditModal(p);
                    } else {
                      selectProfile(p.id);
                      router.push("/");
                    }
                  }}
                  className={`relative h-32 w-32 overflow-hidden rounded-3xl border-2 transition-all duration-200 hover:scale-105 ${
                    isActive
                      ? "border-orange-500 shadow-xl shadow-orange-500/25"
                      : "border-white/10 hover:border-white/40"
                  }`}
                >
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="h-full w-full object-cover"
                  />
                  {manageMode && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <Pencil className="h-7 w-7 text-white" />
                    </div>
                  )}
                  {!manageMode && isActive && (
                    <div className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                  )}
                </button>

                {manageMode && profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-500"
                    title="Excluir perfil"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="text-center">
                <p className="text-base font-bold text-white group-hover:text-orange-400">
                  {p.name}
                </p>
                {p.isKids && (
                  <span className="mt-0.5 inline-block rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                    Modo Kids
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {profiles.length < MAX_PROFILES_PER_ACCOUNT && (
          <button
            type="button"
            onClick={openCreateModal}
            className="flex flex-col items-center gap-3 text-zinc-400 transition hover:text-white"
          >
            <div className="flex h-32 w-32 items-center justify-center rounded-3xl border-2 border-dashed border-white/20 bg-white/[0.03] transition hover:border-orange-500/60 hover:bg-orange-500/10">
              <Plus className="h-10 w-10" />
            </div>
            <span className="text-sm font-semibold">Adicionar Perfil</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => setManageMode((v) => !v)}
        className="mt-12 rounded-full border border-white/20 px-7 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-white hover:text-white"
      >
        {manageMode ? "Concluir gerenciamento" : "Gerenciar perfis"}
      </button>

      {/* Create / Edit Modal */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-3xl border border-white/15 bg-[#12121a] p-6 shadow-2xl"
          >
            <h2 className="text-xl font-black text-white">
              {editing ? "Editar Perfil" : "Novo Perfil"}
            </h2>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do perfil
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maratona Xianxia"
                  className="w-full rounded-xl border border-white/10 bg-[#09090d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Escolha um avatar
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {PROFILE_AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarUrl(av.url)}
                      className={`overflow-hidden rounded-xl border-2 transition ${
                        avatarUrl === av.url
                          ? "scale-105 border-orange-500"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                      title={av.label}
                    >
                      <img src={av.url} alt={av.label} className="aspect-square w-full" />
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <span className="text-sm text-zinc-200">Perfil infantil (Kids)</span>
                <input
                  type="checkbox"
                  checked={isKids}
                  onChange={(e) => setIsKids(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <span className="text-sm text-zinc-200">
                  Reproduzir próximo episódio automaticamente
                </span>
                <input
                  type="checkbox"
                  checked={autoplayNext}
                  onChange={(e) => setAutoplayNext(e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-zinc-300 hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-orange-500 px-5 py-2 text-sm font-bold text-white hover:bg-orange-400 disabled:opacity-50"
              >
                {saving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
