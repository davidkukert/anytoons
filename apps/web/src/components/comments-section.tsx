"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Eye,
  Heart,
  MessageSquare,
  Reply,
  Send,
  Trash2,
} from "lucide-react";
import type { CommentDTO } from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/providers/app-provider";

interface CommentsSectionProps {
  episodeId: string;
}

export function CommentsSection({ episodeId }: CommentsSectionProps) {
  const { user, activeProfile } = useApp();
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [content, setContent] = useState("");
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [replyTo, setReplyTo] = useState<CommentDTO | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    try {
      const data = await apiFetch<{ comments: CommentDTO[]; total: number }>(
        `/api/community/episodes/${episodeId}/comments`
      );
      setComments(data.comments);
      setTotal(data.total);
    } catch {
      setComments([]);
    }
  }, [episodeId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !user) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/community/episodes/${episodeId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          content: content.trim(),
          isSpoiler,
          parentId: replyTo?.id ?? null,
        }),
      });
      setContent("");
      setIsSpoiler(false);
      setReplyTo(null);
      await loadComments();
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (commentId: string) => {
    await apiFetch(`/api/community/comments/${commentId}/like`, {
      method: "POST",
    });
    await loadComments();
  };

  const handleDelete = async (commentId: string) => {
    await apiFetch(`/api/community/comments/${commentId}`, {
      method: "DELETE",
    });
    await loadComments();
  };

  const revealSpoiler = (id: string) => {
    setRevealedIds((prev) => new Set(prev).add(id));
  };

  const renderComment = (comment: CommentDTO, isReply = false) => {
    const canDelete =
      user?.role === "admin" || activeProfile?.id === comment.profile.id;
    const hiddenSpoiler = comment.isSpoiler && !revealedIds.has(comment.id);

    return (
      <div
        key={comment.id}
        className={`rounded-2xl border border-white/10 bg-[#12121a] p-4 ${
          isReply ? "ml-8 mt-2 border-white/5 bg-[#0e0e15]" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={comment.profile.avatarUrl}
              alt={comment.profile.name}
              className="h-9 w-9 rounded-full"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">
                  {comment.profile.name}
                </span>
                {comment.isSpoiler && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    Spoiler
                  </span>
                )}
              </div>
              <span className="text-[11px] text-zinc-500">
                {new Date(comment.createdAt).toLocaleString("pt-BR")}
              </span>
            </div>
          </div>

          {canDelete && (
            <button
              type="button"
              onClick={() => handleDelete(comment.id)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
              title="Excluir comentário"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3">
          {hiddenSpoiler ? (
            <button
              type="button"
              onClick={() => revealSpoiler(comment.id)}
              className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              <Eye className="h-4 w-4" />
              Comentário marcado como spoiler — clique para revelar
            </button>
          ) : (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
              {comment.content}
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-4 text-xs text-zinc-400">
          <button
            type="button"
            onClick={() => handleLike(comment.id)}
            className="flex items-center gap-1.5 transition hover:text-rose-400"
          >
            <Heart className="h-3.5 w-3.5" />
            {comment.likesCount}
          </button>
          {!isReply && user && (
            <button
              type="button"
              onClick={() => setReplyTo(comment)}
              className="flex items-center gap-1.5 transition hover:text-orange-400"
            >
              <Reply className="h-3.5 w-3.5" />
              Responder
            </button>
          )}
        </div>

        {comment.replies && comment.replies.length > 0 && (
          <div className="mt-3 space-y-2">
            {comment.replies.map((reply) => renderComment(reply, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="mt-10">
      <div className="mb-5 flex items-center gap-2">
        <MessageSquare className="h-5 w-5 text-orange-400" />
        <h2 className="text-xl font-extrabold text-white">
          Comentários ({total})
        </h2>
      </div>

      {user ? (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-2xl border border-white/10 bg-[#12121a] p-4"
        >
          {replyTo && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-xs text-zinc-300">
              <span>
                Respondendo a <strong>{replyTo.profile.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-orange-400 hover:underline"
              >
                Cancelar
              </button>
            </div>
          )}

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Comentar como ${activeProfile?.name || user.name}...`}
            className="w-full rounded-xl border border-white/10 bg-[#09090d] p-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={isSpoiler}
                onChange={(e) => setIsSpoiler(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Marcar como spoiler
            </label>

            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-orange-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Publicando..." : "Publicar"}
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-6 flex items-center justify-between rounded-2xl border border-white/10 bg-[#12121a] p-4">
          <p className="text-sm text-zinc-300">
            Entre na sua conta para comentar e interagir com a comunidade.
          </p>
          <Link
            href="/auth/login"
            className="rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-400"
          >
            Entrar
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {comments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
            Nenhum comentário ainda neste episódio. Comece a discussão!
          </p>
        ) : (
          comments.map((c) => renderComment(c))
        )}
      </div>
    </section>
  );
}
