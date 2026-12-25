"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ListVideo,
  Play,
} from "lucide-react";
import {
  formatDuration,
  MEDIA_TYPE_LABELS,
  type EpisodePlaybackDTO,
  type SubtitleStylePreferences,
  type WatchPartyChatMessageDTO,
  type WatchPartyParticipantDTO,
  type WatchPartyRoomDTO,
} from "@anytoons/shared";
import { apiFetch } from "@/lib/api";
import { API_BASE_URL } from "@/lib/auth-client";
import { useApp } from "@/providers/app-provider";
import { VideoPlayer, type PartySyncSignal } from "@/components/video-player";
import { CommentsSection } from "@/components/comments-section";
import { WatchPartyPanel } from "@/components/watch-party-panel";

function WatchPageContent() {
  const params = useParams<{ episodeId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, activeProfile, refreshProfiles } = useApp();

  const [data, setData] = useState<EpisodePlaybackDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [theaterMode, setTheaterMode] = useState(false);

  // Watch Party state
  const partyCodeFromUrl = searchParams.get("party")?.toUpperCase() || null;
  const [roomCode, setRoomCode] = useState<string | null>(partyCodeFromUrl);
  const [wsConnected, setWsConnected] = useState(false);
  const [hostProfileId, setHostProfileId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<WatchPartyParticipantDTO[]>([]);
  const [chatMessages, setChatMessages] = useState<WatchPartyChatMessageDTO[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [partyError, setPartyError] = useState<string | null>(null);
  const [creatingParty, setCreatingParty] = useState(false);
  const [partySyncSignal, setPartySyncSignal] = useState<PartySyncSignal | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const guestIdRef = useRef<string>(`guest-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    setRoomCode(partyCodeFromUrl);
  }, [partyCodeFromUrl]);

  useEffect(() => {
    if (!params?.episodeId) return;
    let active = true;
    setLoading(true);
    apiFetch<EpisodePlaybackDTO>(`/api/episodes/${params.episodeId}`, {
      profileId: activeProfile?.id,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params?.episodeId, activeProfile?.id]);

  // Connect WebSocket when in a Watch Party room
  useEffect(() => {
    if (!roomCode) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      setParticipants([]);
      setChatMessages([]);
      setNotices([]);
      return;
    }

    const wsBase = API_BASE_URL.replace(/^http/i, "ws");
    const ws = new WebSocket(`${wsBase}/ws/party/${roomCode}`);
    wsRef.current = ws;
    setPartyError(null);

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: "join",
          profileId: activeProfile?.id || guestIdRef.current,
          name: activeProfile?.name || user?.name || "Convidado",
          avatarUrl:
            activeProfile?.avatarUrl ||
            "https://api.dicebear.com/9.x/adventurer/svg?seed=Guest&backgroundColor=7c3aed",
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (msg.type === "error") {
          setPartyError(String(msg.message || "Sala encerrada."));
          setRoomCode(null);
          return;
        }
        if (msg.type === "room_state") {
          const room = msg.room as WatchPartyRoomDTO;
          setHostProfileId(room.hostProfileId);
          setParticipants(room.participants ?? []);
          setChatMessages((msg.messages as WatchPartyChatMessageDTO[]) ?? []);
          setPartySyncSignal({
            isPlaying: room.isPlaying,
            currentTimeSeconds: room.currentTimeSeconds,
            receivedAt: Date.now(),
          });
          if (room.episodeId && room.episodeId !== params?.episodeId) {
            router.push(`/watch/${room.episodeId}?party=${room.roomCode}`);
          }
          return;
        }
        if (msg.type === "participants_update") {
          setHostProfileId(String(msg.hostProfileId || ""));
          setParticipants((msg.participants as WatchPartyParticipantDTO[]) ?? []);
          return;
        }
        if (msg.type === "playback_sync") {
          const targetEp = String(msg.episodeId || "");
          if (targetEp && targetEp !== params?.episodeId) {
            router.push(`/watch/${targetEp}?party=${roomCode}`);
          }
          setPartySyncSignal({
            isPlaying: Boolean(msg.isPlaying),
            currentTimeSeconds: Number(msg.currentTimeSeconds ?? 0),
            receivedAt: Date.now(),
          });
          return;
        }
        if (msg.type === "chat_message") {
          const chatMsg = msg.message as WatchPartyChatMessageDTO;
          setChatMessages((prev) => [...prev.slice(-79), chatMsg]);
          return;
        }
        if (msg.type === "system_notice") {
          setNotices((prev) => [...prev.slice(-5), String(msg.text || "")]);
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onerror = () => {
      setPartyError("Não foi possível conectar à sala Watch Party.");
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [roomCode, activeProfile?.id, activeProfile?.name, activeProfile?.avatarUrl, user?.name, params?.episodeId, router]);

  const myIdentityId = activeProfile?.id || guestIdRef.current;
  const isPartyHost = Boolean(roomCode && hostProfileId && myIdentityId === hostProfileId);

  const handleCreateParty = async () => {
    if (!data) return;
    setCreatingParty(true);
    setPartyError(null);
    try {
      const res = await apiFetch<{ room: WatchPartyRoomDTO }>("/api/party", {
        method: "POST",
        body: JSON.stringify({ episodeId: data.episode.id }),
      });
      setRoomCode(res.room.roomCode);
      router.replace(`/watch/${data.episode.id}?party=${res.room.roomCode}`);
    } catch (err) {
      setPartyError(
        err instanceof Error ? err.message : "Erro ao criar Watch Party."
      );
    } finally {
      setCreatingParty(false);
    }
  };

  const handleJoinParty = async (code: string) => {
    setPartyError(null);
    try {
      const res = await apiFetch<{ room: WatchPartyRoomDTO }>(`/api/party/${code}`);
      setRoomCode(res.room.roomCode);
      router.push(`/watch/${res.room.episodeId}?party=${res.room.roomCode}`);
    } catch (err) {
      setPartyError(
        err instanceof Error ? err.message : "Sala não encontrada."
      );
    }
  };

  const handleLeaveParty = () => {
    setRoomCode(null);
    if (data) {
      router.replace(`/watch/${data.episode.id}`);
    }
  };

  const handlePartyControlEvent = useCallback(
    (isPlaying: boolean, currentTimeSeconds: number) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !data) return;
      wsRef.current.send(
        JSON.stringify({
          type: "sync",
          isPlaying,
          currentTimeSeconds,
          episodeId: data.episode.id,
        })
      );
    },
    [data]
  );

  const handleSendPartyChat = (text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "chat", text }));
  };

  const handleSubtitleStyleChange = useCallback(
    (style: SubtitleStylePreferences) => {
      if (!user || !activeProfile) return;
      apiFetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        body: JSON.stringify({ subtitleStyle: style }),
      })
        .then(() => refreshProfiles())
        .catch(() => {});
    },
    [user, activeProfile, refreshProfiles]
  );

  const handleProgressSync = useCallback(
    (progressSeconds: number, durationSeconds: number, completed?: boolean) => {
      if (!user || !data) return;
      apiFetch("/api/history/progress", {
        method: "POST",
        body: JSON.stringify({
          episodeId: data.episode.id,
          progressSeconds,
          durationSeconds,
          completed,
        }),
      }).catch(() => {});
    },
    [user, data]
  );

  const navigateEpisode = useCallback(
    (targetEpisodeId: string) => {
      if (roomCode && isPartyHost && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "sync",
            isPlaying: false,
            currentTimeSeconds: 0,
            episodeId: targetEpisodeId,
          })
        );
      }
      router.push(
        roomCode
          ? `/watch/${targetEpisodeId}?party=${roomCode}`
          : `/watch/${targetEpisodeId}`
      );
    },
    [roomCode, isPartyHost, router]
  );

  const handleNextEpisode = useCallback(() => {
    if (data?.nextEpisodeId) {
      navigateEpisode(data.nextEpisodeId);
    }
  }, [data?.nextEpisodeId, navigateEpisode]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-white">Episódio não encontrado</h1>
        <Link
          href="/catalog"
          className="mt-4 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const { episode, title, seasonEpisodes, previousEpisodeId, nextEpisodeId } = data;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/title/${title.slug}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-300 transition hover:text-orange-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para {title.title}
        </Link>
        <span
          className={`rounded-full px-3 py-0.5 text-xs font-extrabold uppercase ${
            title.type === "DONGHUA"
              ? "bg-cyan-500/20 text-cyan-300"
              : "bg-orange-500/20 text-orange-300"
          }`}
        >
          {MEDIA_TYPE_LABELS[title.type]} • Temporada {episode.seasonNumber}
        </span>
      </div>

      {/* Theater Mode full-width player */}
      {theaterMode && (
        <div className="mb-6">
          <VideoPlayer
            episodeId={episode.id}
            title={`${title.title} — T${episode.seasonNumber} Ep ${episode.episodeNumber}: ${episode.title}`}
            posterUrl={episode.thumbnailUrl || title.bannerUrl}
            sources={episode.sources}
            subtitles={episode.subtitles}
            initialProgressSeconds={data.watchProgress?.progressSeconds ?? 0}
            introStartSeconds={episode.introStartSeconds}
            introEndSeconds={episode.introEndSeconds}
            nextEpisodeId={nextEpisodeId}
            autoplayNext={activeProfile?.autoplayNext ?? true}
            subtitleStyle={activeProfile?.subtitleStyle}
            onSubtitleStyleChange={handleSubtitleStyleChange}
            theaterMode={theaterMode}
            onToggleTheaterMode={() => setTheaterMode((v) => !v)}
            inParty={Boolean(roomCode)}
            isPartyHost={isPartyHost}
            partySyncSignal={partySyncSignal}
            onPartyControlEvent={handlePartyControlEvent}
            onProgressSync={handleProgressSync}
            onNextEpisode={handleNextEpisode}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 xl:col-span-9">
          {!theaterMode && (
            <VideoPlayer
              episodeId={episode.id}
              title={`${title.title} — T${episode.seasonNumber} Ep ${episode.episodeNumber}: ${episode.title}`}
              posterUrl={episode.thumbnailUrl || title.bannerUrl}
              sources={episode.sources}
              subtitles={episode.subtitles}
              initialProgressSeconds={data.watchProgress?.progressSeconds ?? 0}
              introStartSeconds={episode.introStartSeconds}
              introEndSeconds={episode.introEndSeconds}
              nextEpisodeId={nextEpisodeId}
              autoplayNext={activeProfile?.autoplayNext ?? true}
              subtitleStyle={activeProfile?.subtitleStyle}
              onSubtitleStyleChange={handleSubtitleStyleChange}
              theaterMode={theaterMode}
              onToggleTheaterMode={() => setTheaterMode((v) => !v)}
              inParty={Boolean(roomCode)}
              isPartyHost={isPartyHost}
              partySyncSignal={partySyncSignal}
              onPartyControlEvent={handlePartyControlEvent}
              onProgressSync={handleProgressSync}
              onNextEpisode={handleNextEpisode}
            />
          )}

          {/* Episode Navigation + Details */}
          <div className={`${theaterMode ? "" : "mt-5"} rounded-2xl border border-white/10 bg-[#12121a] p-5`}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  {title.title} • {episode.seasonName}
                </p>
                <h1 className="mt-1 text-xl font-black text-white sm:text-2xl">
                  Episódio {episode.episodeNumber}: {episode.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(episode.durationSeconds)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {episode.viewsCount.toLocaleString("pt-BR")} visualizações
                  </span>
                  {episode.airDate && <span>Exibido em {episode.airDate}</span>}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {previousEpisodeId && (
                  <button
                    type="button"
                    onClick={() => navigateEpisode(previousEpisodeId)}
                    className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/15"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Anterior
                  </button>
                )}
                {nextEpisodeId && (
                  <button
                    type="button"
                    onClick={() => navigateEpisode(nextEpisodeId)}
                    className="flex items-center gap-1 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-400"
                  >
                    Próximo
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {episode.synopsis && (
              <p className="mt-4 border-t border-white/10 pt-4 text-sm leading-relaxed text-zinc-300">
                {episode.synopsis}
              </p>
            )}
          </div>

          <CommentsSection episodeId={episode.id} />
        </div>

        {/* Right Sidebar: Watch Party + Episode List */}
        <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
          <WatchPartyPanel
            isAuthenticated={Boolean(user)}
            roomCode={roomCode}
            connected={wsConnected}
            isHost={isPartyHost}
            participants={participants}
            messages={chatMessages}
            notices={notices}
            error={partyError}
            creating={creatingParty}
            onCreateRoom={handleCreateParty}
            onJoinRoom={handleJoinParty}
            onLeaveRoom={handleLeaveParty}
            onSendMessage={handleSendPartyChat}
          />

          <div className="rounded-2xl border border-white/10 bg-[#12121a] p-4">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ListVideo className="h-4 w-4 text-orange-400" />
                <h2 className="text-sm font-extrabold text-white">
                  {episode.seasonName}
                </h2>
              </div>
              <span className="text-xs text-zinc-400">
                {seasonEpisodes.length} eps
              </span>
            </div>

            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {seasonEpisodes.map((ep) => {
                const isCurrent = ep.id === episode.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => navigateEpisode(ep.id)}
                    className={`group flex w-full gap-3 rounded-xl border p-2 text-left transition ${
                      isCurrent
                        ? "border-orange-500/60 bg-orange-500/15"
                        : "border-transparent bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                      <img
                        src={ep.thumbnailUrl || title.bannerUrl}
                        alt={ep.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <Play
                          className={`h-4 w-4 ${
                            isCurrent
                              ? "fill-orange-400 text-orange-400"
                              : "fill-white text-white opacity-80"
                          }`}
                        />
                      </div>
                      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[10px] font-bold text-white">
                        {ep.episodeNumber}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-center overflow-hidden">
                      <p
                        className={`line-clamp-2 text-xs font-bold ${
                          isCurrent
                            ? "text-orange-300"
                            : "text-white group-hover:text-orange-400"
                        }`}
                      >
                        Ep {ep.episodeNumber} • {ep.title}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {formatDuration(ep.durationSeconds)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="aspect-video w-full animate-pulse rounded-2xl bg-white/5" />
        </div>
      }
    >
      <WatchPageContent />
    </Suspense>
  );
}
