"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Radio,
  Send,
  Users,
} from "lucide-react";
import type {
  WatchPartyChatMessageDTO,
  WatchPartyParticipantDTO,
} from "@anytoons/shared";

interface WatchPartyPanelProps {
  isAuthenticated: boolean;
  roomCode: string | null;
  connected: boolean;
  isHost: boolean;
  participants: WatchPartyParticipantDTO[];
  messages: WatchPartyChatMessageDTO[];
  notices: string[];
  error: string | null;
  creating: boolean;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendMessage: (text: string) => void;
}

export function WatchPartyPanel({
  isAuthenticated,
  roomCode,
  connected,
  isHost,
  participants,
  messages,
  notices,
  error,
  creating,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendMessage,
}: WatchPartyPanelProps) {
  const [joinInput, setJoinInput] = useState("");
  const [chatText, setChatText] = useState("");
  const [copied, setCopied] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, notices.length]);

  const copyInvite = async () => {
    if (!roomCode || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("party", roomCode);
    await navigator.clipboard.writeText(url.toString()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!roomCode) {
    return (
      <div className="rounded-2xl border border-violet-500/25 bg-[#12121a] p-4">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-extrabold text-white">
            Watch Party (Assistir Junto)
          </h3>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Crie uma sala sincronizada via WebSocket para assistir com amigos e conversar ao
          vivo.
        </p>

        {error && (
          <p className="mt-2 rounded-lg border border-rose-500/30 bg-rose-950/40 px-2.5 py-1.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {isAuthenticated ? (
          <button
            type="button"
            disabled={creating}
            onClick={onCreateRoom}
            className="mt-3 w-full rounded-xl bg-violet-600 py-2 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            {creating ? "Criando sala..." : "Criar nova sala"}
          </button>
        ) : (
          <Link
            href="/auth/login"
            className="mt-3 block w-full rounded-xl bg-violet-600 py-2 text-center text-xs font-bold text-white hover:bg-violet-500"
          >
            Entre para criar uma sala
          </Link>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (joinInput.trim()) {
              onJoinRoom(joinInput.trim().toUpperCase());
              setJoinInput("");
            }
          }}
          className="mt-3 flex gap-1.5 border-t border-white/10 pt-3"
        >
          <input
            type="text"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
            placeholder="Código da sala (ex: ANY7K2)"
            maxLength={8}
            className="flex-1 rounded-xl border border-white/10 bg-[#09090d] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white placeholder-zinc-500 outline-none focus:border-violet-500"
          />
          <button
            type="submit"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
          >
            Entrar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-violet-500/35 bg-[#12121a]">
      {/* Room Header */}
      <div className="border-b border-white/10 bg-violet-950/30 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connected ? "animate-pulse bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span className="text-xs font-extrabold tracking-wider text-white">
              SALA {roomCode}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={copyInvite}
              className="flex items-center gap-1 rounded-lg bg-violet-600/80 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-500"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copiado!" : "Convidar"}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-lg border border-white/15 p-1 text-zinc-300 hover:bg-rose-500/20 hover:text-rose-300"
              title="Sair da sala"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Participants */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-violet-300" />
          <span className="text-[11px] text-zinc-300">
            {participants.length} online:
          </span>
          {participants.map((p) => (
            <span
              key={p.profileId}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[11px] font-medium text-zinc-200"
            >
              <img
                src={p.avatarUrl}
                alt={p.name}
                className="h-4 w-4 rounded-full"
              />
              {p.name}
              {p.isHost && <Crown className="h-3 w-3 text-amber-400" />}
            </span>
          ))}
        </div>

        <p className="mt-1.5 text-[10px] text-violet-200/80">
          {isHost
            ? "Você controla play, pause e timeline para todos na sala."
            : "Seu player está sincronizado automaticamente com o anfitrião."}
        </p>
      </div>

      {/* Live Chat */}
      <div className="h-72 space-y-2.5 overflow-y-auto p-3.5">
        {notices.slice(-3).map((n, idx) => (
          <p key={`n-${idx}`} className="text-center text-[11px] text-zinc-500">
            {n}
          </p>
        ))}

        {messages.length === 0 ? (
          <p className="py-10 text-center text-xs text-zinc-500">
            Envie uma mensagem para começar o chat ao vivo!
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex items-start gap-2">
              <img
                src={m.avatarUrl}
                alt={m.name}
                className="mt-0.5 h-6 w-6 shrink-0 rounded-full"
              />
              <div className="min-w-0 flex-1 rounded-xl bg-white/[0.04] px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-bold text-orange-300">
                    {m.name}
                  </span>
                  <span className="text-[10px] text-zinc-600">
                    {new Date(m.createdAt).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="break-words text-xs text-zinc-200">{m.text}</p>
              </div>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Chat input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!chatText.trim()) return;
          onSendMessage(chatText.trim());
          setChatText("");
        }}
        className="flex gap-2 border-t border-white/10 p-2.5"
      >
        <input
          type="text"
          value={chatText}
          onChange={(e) => setChatText(e.target.value)}
          placeholder="Escreva no chat ao vivo..."
          maxLength={500}
          className="flex-1 rounded-xl border border-white/10 bg-[#09090d] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
        />
        <button
          type="submit"
          disabled={!connected || !chatText.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-40"
          aria-label="Enviar mensagem"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
