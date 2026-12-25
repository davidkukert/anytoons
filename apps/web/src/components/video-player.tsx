"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  FastForward,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AUDIO_TYPE_LABELS,
  DEFAULT_SUBTITLE_STYLE,
  formatDuration,
  type EpisodeSourceDTO,
  type EpisodeSubtitleDTO,
  type SubtitleStylePreferences,
} from "@anytoons/shared";
import { AssSubtitleOverlay } from "./ass-subtitle-overlay";

export interface PartySyncSignal {
  isPlaying: boolean;
  currentTimeSeconds: number;
  receivedAt: number;
}

interface VideoPlayerProps {
  episodeId: string;
  title: string;
  posterUrl?: string;
  sources: EpisodeSourceDTO[];
  subtitles: EpisodeSubtitleDTO[];
  initialProgressSeconds?: number;
  introStartSeconds?: number | null;
  introEndSeconds?: number | null;
  nextEpisodeId?: string | null;
  autoplayNext?: boolean;
  subtitleStyle?: SubtitleStylePreferences | null;
  onSubtitleStyleChange?: (style: SubtitleStylePreferences) => void;
  theaterMode?: boolean;
  onToggleTheaterMode?: () => void;
  inParty?: boolean;
  isPartyHost?: boolean;
  partySyncSignal?: PartySyncSignal | null;
  onPartyControlEvent?: (isPlaying: boolean, currentTimeSeconds: number) => void;
  onProgressSync?: (progressSeconds: number, durationSeconds: number, completed?: boolean) => void;
  onNextEpisode?: () => void;
}

interface HlsQualityLevel {
  index: number;
  label: string;
}

export function VideoPlayer({
  episodeId,
  title,
  posterUrl,
  sources,
  subtitles,
  initialProgressSeconds = 0,
  introStartSeconds,
  introEndSeconds,
  nextEpisodeId,
  autoplayNext = true,
  subtitleStyle,
  onSubtitleStyleChange,
  theaterMode = false,
  onToggleTheaterMode,
  inParty = false,
  isPartyHost = false,
  partySyncSignal,
  onPartyControlEvent,
  onProgressSync,
  onNextEpisode,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastSyncRef = useRef<number>(0);
  const restoredProgressRef = useRef<boolean>(false);
  const applyingRemoteSyncRef = useRef<boolean>(false);

  const defaultSource = sources.find((s) => s.isDefault) ?? sources[0] ?? null;
  const [selectedSourceId, setSelectedSourceId] = useState<string>(defaultSource?.id ?? "");
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string>(
    subtitles.find((s) => s.isDefault)?.id ?? "off"
  );

  const [localSubStyle, setLocalSubStyle] = useState<SubtitleStylePreferences>(
    subtitleStyle ?? DEFAULT_SUBTITLE_STYLE
  );

  useEffect(() => {
    if (subtitleStyle) {
      setLocalSubStyle(subtitleStyle);
    }
  }, [subtitleStyle]);

  const [hlsLevels, setHlsLevels] = useState<HlsQualityLevel[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [openMenu, setOpenMenu] = useState<"settings" | "subtitles" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);

  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSource =
    sources.find((s) => s.id === selectedSourceId) ?? defaultSource;
  const activeSubtitle =
    subtitles.find((s) => s.id === selectedSubtitleId) ?? null;
  const isAssActive =
    activeSubtitle?.format === "ASS" ||
    Boolean(activeSubtitle?.url.toLowerCase().endsWith(".ass")) ||
    Boolean(activeSubtitle?.url.toLowerCase().endsWith(".ssa"));
  const vttSubtitles = subtitles.filter(
    (s) =>
      s.format !== "ASS" &&
      !s.url.toLowerCase().endsWith(".ass") &&
      !s.url.toLowerCase().endsWith(".ssa")
  );

  useEffect(() => {
    setPipSupported(
      typeof document !== "undefined" && Boolean(document.pictureInPictureEnabled)
    );
  }, []);

  // Reset source selection when episode changes
  useEffect(() => {
    const def = sources.find((s) => s.isDefault) ?? sources[0];
    setSelectedSourceId(def?.id ?? "");
    setSelectedSubtitleId(subtitles.find((s) => s.isDefault)?.id ?? "off");
    restoredProgressRef.current = false;
    setNextCountdown(null);
    setErrorMsg(null);
  }, [episodeId, sources, subtitles]);

  // Attach HLS or MP4 stream
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentSource) return;

    setErrorMsg(null);
    setHlsLevels([]);
    setSelectedQuality(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls =
      currentSource.format === "HLS" || currentSource.url.includes(".m3u8");

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsRef.current = hls;
      hls.loadSource(currentSource.url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const levels: HlsQualityLevel[] = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Nível ${idx + 1}`,
        }));
        setHlsLevels(levels.reverse());
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setErrorMsg(
            "Não foi possível carregar o stream HLS. Tente alternar para outra fonte nos ajustes."
          );
        }
      });
    } else if (isHls && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = currentSource.url;
    } else {
      video.src = currentSource.url;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentSource]);

  // Sync active WebVTT track on the HTMLVideoElement
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const applyTracks = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        const track = video.textTracks[i];
        const matchingSub = vttSubtitles[i];
        if (!isAssActive && matchingSub && matchingSub.id === selectedSubtitleId) {
          track.mode = "showing";
        } else {
          track.mode = "disabled";
        }
      }
    };

    applyTracks();
    const timer = setTimeout(applyTracks, 350);
    return () => clearTimeout(timer);
  }, [selectedSubtitleId, vttSubtitles, isAssActive, currentSource]);

  // Apply Watch Party remote sync for non-host participants
  useEffect(() => {
    if (!inParty || isPartyHost || !partySyncSignal || !videoRef.current) return;
    const video = videoRef.current;

    applyingRemoteSyncRef.current = true;
    const drift = Math.abs(video.currentTime - partySyncSignal.currentTimeSeconds);
    if (drift > 1.5) {
      video.currentTime = partySyncSignal.currentTimeSeconds;
    }

    if (partySyncSignal.isPlaying && video.paused) {
      video.play().catch(() => {});
    } else if (!partySyncSignal.isPlaying && !video.paused) {
      video.pause();
    }

    const release = setTimeout(() => {
      applyingRemoteSyncRef.current = false;
    }, 300);
    return () => clearTimeout(release);
  }, [inParty, isPartyHost, partySyncSignal]);

  // Next episode countdown
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      onNextEpisode?.();
      return;
    }
    const id = setTimeout(
      () => setNextCountdown((c) => (c !== null ? c - 1 : null)),
      1000
    );
    return () => clearTimeout(id);
  }, [nextCountdown, onNextEpisode]);

  const emitPartySync = useCallback(
    (playing: boolean, timeSec: number) => {
      if (inParty && isPartyHost && !applyingRemoteSyncRef.current) {
        onPartyControlEvent?.(playing, timeSec);
      }
    },
    [inParty, isPartyHost, onPartyControlEvent]
  );

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const target = Math.max(
        0,
        Math.min(video.duration || 0, video.currentTime + delta)
      );
      video.currentTime = target;
      emitPartySync(!video.paused, target);
    },
    [emitPartySync]
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP rejection if media not ready
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.code === "Space" || e.key.toLowerCase() === "k") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key.toLowerCase() === "m") {
        toggleMute();
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "t" && onToggleTheaterMode) {
        onToggleTheaterMode();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [togglePlay, seekBy, toggleMute, toggleFullscreen, onToggleTheaterMode]);

  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => {
      if (isPlaying && !openMenu) setShowControls(false);
    }, 3000);
  };

  const handleQualitySelect = (levelIndex: number) => {
    setSelectedQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handleSpeedSelect = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const updateSubStyle = (patch: Partial<SubtitleStylePreferences>) => {
    const updated = { ...localSubStyle, ...patch };
    setLocalSubStyle(updated);
    onSubtitleStyleChange?.(updated);
  };

  const showSkipIntro =
    introStartSeconds !== null &&
    introStartSeconds !== undefined &&
    introEndSeconds !== null &&
    introEndSeconds !== undefined &&
    currentTime >= introStartSeconds &&
    currentTime < introEndSeconds;

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const vttFontRem =
    localSubStyle.fontSize === "sm"
      ? "0.88rem"
      : localSubStyle.fontSize === "lg"
      ? "1.3rem"
      : localSubStyle.fontSize === "xl"
      ? "1.55rem"
      : "1.08rem";

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        if (isPlaying && !openMenu) setShowControls(false);
      }}
      className="anytoons-player group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl select-none"
    >
      {/* Dynamic WebVTT cue appearance */}
      <style>{`
        .anytoons-player video::cue {
          color: ${localSubStyle.textColor};
          font-size: ${vttFontRem};
          background-color: rgba(9, 9, 13, ${localSubStyle.backgroundOpacity});
          text-shadow: 0 2px 6px rgba(0, 0, 0, 0.95);
        }
      `}</style>

      <video
        ref={videoRef}
        poster={posterUrl}
        playsInline
        crossOrigin="anonymous"
        onClick={() => {
          setOpenMenu(null);
          togglePlay();
        }}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDuration(v.duration || 0);
          v.playbackRate = playbackRate;
          if (
            !inParty &&
            !restoredProgressRef.current &&
            initialProgressSeconds > 5 &&
            v.duration > initialProgressSeconds + 15
          ) {
            v.currentTime = initialProgressSeconds;
            restoredProgressRef.current = true;
          }
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setCurrentTime(v.currentTime);
          const now = Date.now();
          if (onProgressSync && now - lastSyncRef.current > 10000 && v.duration > 0) {
            lastSyncRef.current = now;
            onProgressSync(v.currentTime, v.duration);
          }
        }}
        onPlay={(e) => {
          setIsPlaying(true);
          setNextCountdown(null);
          emitPartySync(true, e.currentTarget.currentTime);
        }}
        onPause={(e) => {
          setIsPlaying(false);
          const v = e.currentTarget;
          if (onProgressSync && v.duration > 0) {
            onProgressSync(v.currentTime, v.duration);
          }
          emitPartySync(false, v.currentTime);
        }}
        onEnded={(e) => {
          setIsPlaying(false);
          const v = e.currentTarget;
          if (onProgressSync && v.duration > 0) {
            onProgressSync(v.duration, v.duration, true);
          }
          if (nextEpisodeId && autoplayNext && onNextEpisode && (!inParty || isPartyHost)) {
            setNextCountdown(6);
          }
        }}
        className="h-full w-full cursor-pointer object-contain"
      >
        {vttSubtitles.map((sub) => (
          <track
            key={sub.id}
            kind="subtitles"
            src={sub.url}
            srcLang={sub.languageCode}
            label={sub.label}
            default={!isAssActive && sub.id === selectedSubtitleId}
          />
        ))}
      </video>

      {/* Stylized ASS/SSA Fansub Overlay */}
      {isAssActive && activeSubtitle && (
        <AssSubtitleOverlay
          url={activeSubtitle.url}
          currentTime={currentTime}
          stylePrefs={localSubStyle}
        />
      )}

      {/* Watch Party Role Pill */}
      {inParty && (
        <div className="pointer-events-none absolute left-4 top-4 z-20 flex items-center gap-2 rounded-full border border-violet-500/40 bg-violet-950/80 px-3 py-1 text-[11px] font-bold text-violet-200 backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Watch Party {isPartyHost ? "• Você é o anfitrião" : "• Sincronizado"}
        </div>
      )}

      {/* Error banner */}
      {errorMsg && (
        <div className="absolute inset-x-4 top-4 z-20 rounded-xl border border-rose-500/40 bg-rose-950/85 px-4 py-3 text-sm text-rose-100 backdrop-blur-md">
          {errorMsg}
        </div>
      )}

      {/* Center Play Overlay when paused */}
      {!isPlaying && !errorMsg && (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 z-20 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-500/90 text-white shadow-2xl shadow-orange-500/40 backdrop-blur-sm transition hover:scale-110 hover:bg-orange-500"
          aria-label="Reproduzir"
        >
          <Play className="ml-1 h-9 w-9 fill-white" />
        </button>
      )}

      {/* Skip Intro Button */}
      {showSkipIntro && introEndSeconds && (
        <button
          type="button"
          onClick={() => {
            if (videoRef.current) {
              videoRef.current.currentTime = introEndSeconds;
              emitPartySync(!videoRef.current.paused, introEndSeconds);
            }
          }}
          className="absolute bottom-24 right-5 z-20 flex items-center gap-2 rounded-xl border border-white/25 bg-black/80 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-orange-500"
        >
          <FastForward className="h-4 w-4" />
          Pular abertura
        </button>
      )}

      {/* Auto-next episode banner */}
      {nextCountdown !== null && nextEpisodeId && onNextEpisode && (
        <div className="absolute bottom-24 right-5 z-20 flex items-center gap-3 rounded-2xl border border-orange-500/40 bg-[#12121a]/95 p-4 shadow-2xl backdrop-blur-md">
          <div>
            <p className="text-xs font-semibold text-zinc-400">
              Próximo episódio em {nextCountdown}s
            </p>
            <p className="text-sm font-bold text-white">Continuar maratona</p>
          </div>
          <button
            type="button"
            onClick={() => setNextCountdown(null)}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              setNextCountdown(null);
              onNextEpisode();
            }}
            className="flex items-center gap-1 rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-400"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Assistir
          </button>
        </div>
      )}

      {/* Controls Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pb-3 pt-12 transition-opacity duration-300 ${
          showControls || !isPlaying ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-300">
          <span className="line-clamp-1 font-semibold">{title}</span>
          <div className="flex items-center gap-1.5">
            {isAssActive && (
              <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-300">
                ASS
              </span>
            )}
            {currentSource && (
              <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                {currentSource.format} • {AUDIO_TYPE_LABELS[currentSource.audioType]}
              </span>
            )}
          </div>
        </div>

        {/* Scrubber */}
        <div className="group/bar relative mb-3 flex items-center">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              setCurrentTime(val);
              if (videoRef.current) {
                videoRef.current.currentTime = val;
                emitPartySync(!videoRef.current.paused, val);
              }
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-orange-500"
            style={{
              background: `linear-gradient(to right, #f97316 ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
            }}
          />
        </div>

        {/* Bottom row buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="rounded-lg p-1.5 text-white hover:bg-white/15"
              aria-label={isPlaying ? "Pausar" : "Reproduzir"}
            >
              {isPlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="h-5 w-5 fill-white" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-10)}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Voltar 10s"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              title="Avançar 10s"
            >
              <RotateCw className="h-4 w-4" />
            </button>

            {nextEpisodeId && onNextEpisode && (
              <button
                type="button"
                onClick={onNextEpisode}
                className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
                title="Próximo episódio"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            )}

            {/* Volume */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={toggleMute}
                className="rounded-lg p-1.5 text-zinc-200 hover:bg-white/15"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setIsMuted(v === 0);
                  if (videoRef.current) {
                    videoRef.current.volume = v;
                    videoRef.current.muted = v === 0;
                  }
                }}
                className="w-20 cursor-pointer accent-orange-500"
              />
            </div>

            <span className="text-xs font-medium tabular-nums text-zinc-300">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          </div>

          {/* Right controls: Subtitles + Style, Settings, PiP, Theater, Fullscreen */}
          <div className="relative flex items-center gap-1">
            {/* Subtitles & Appearance */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === "subtitles" ? null : "subtitles"))
                }
                className={`rounded-lg p-1.5 transition hover:bg-white/15 ${
                  selectedSubtitleId !== "off" ? "text-orange-400" : "text-zinc-300"
                }`}
                title="Legendas e aparência"
              >
                <Subtitles className="h-5 w-5" />
              </button>

              {openMenu === "subtitles" && (
                <div className="absolute bottom-11 right-0 z-30 w-64 space-y-3 rounded-xl border border-white/15 bg-[#12121a]/95 p-3 shadow-2xl backdrop-blur-xl">
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Faixa de Legenda
                    </p>
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSubtitleId("off")}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          selectedSubtitleId === "off"
                            ? "bg-orange-500/20 font-bold text-orange-300"
                            : "text-zinc-300 hover:bg-white/10"
                        }`}
                      >
                        Desativadas
                      </button>
                      {subtitles.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSubtitleId(sub.id)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                            selectedSubtitleId === sub.id
                              ? "bg-orange-500/20 font-bold text-orange-300"
                              : "text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase">
                            {sub.format || "VTT"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Visual Appearance Controls */}
                  <div className="border-t border-white/10 pt-2.5">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Tamanho da Fonte
                    </p>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: "sm", label: "P" },
                          { id: "md", label: "M" },
                          { id: "lg", label: "G" },
                          { id: "xl", label: "XG" },
                        ] as const
                      ).map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => updateSubStyle({ fontSize: sz.id })}
                          className={`rounded-md py-1 text-xs font-bold ${
                            localSubStyle.fontSize === sz.id
                              ? "bg-orange-500 text-white"
                              : "bg-white/5 text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>

                    <p className="mb-1.5 mt-2.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Cor (WebVTT)
                    </p>
                    <div className="flex gap-2">
                      {[
                        { color: "#ffffff", label: "Branco" },
                        { color: "#facc15", label: "Amarelo" },
                        { color: "#38bdf8", label: "Ciano" },
                      ].map((c) => (
                        <button
                          key={c.color}
                          type="button"
                          onClick={() => updateSubStyle({ textColor: c.color })}
                          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] ${
                            localSubStyle.textColor === c.color
                              ? "border-orange-500 bg-white/10 text-white"
                              : "border-white/10 bg-white/5 text-zinc-400"
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-white/30"
                            style={{ backgroundColor: c.color }}
                          />
                          {c.label}
                        </button>
                      ))}
                    </div>

                    <p className="mb-1.5 mt-2.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Opacidade do Fundo
                    </p>
                    <div className="grid grid-cols-4 gap-1">
                      {[0, 0.5, 0.78, 1].map((op) => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => updateSubStyle({ backgroundOpacity: op })}
                          className={`rounded-md py-1 text-[11px] ${
                            Math.abs(localSubStyle.backgroundOpacity - op) < 0.05
                              ? "bg-orange-500 font-bold text-white"
                              : "bg-white/5 text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          {Math.round(op * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Settings button */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === "settings" ? null : "settings"))
                }
                className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/15 hover:text-white"
                title="Qualidade, fonte e velocidade"
              >
                <Settings className="h-5 w-5" />
              </button>

              {openMenu === "settings" && (
                <div className="absolute bottom-11 right-0 z-30 w-64 space-y-3 rounded-xl border border-white/15 bg-[#12121a]/95 p-3 shadow-2xl backdrop-blur-xl">
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Fonte / Áudio
                    </p>
                    <div className="space-y-1">
                      {sources.map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => {
                            setSelectedSourceId(src.id);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                            currentSource?.id === src.id
                              ? "bg-orange-500/20 font-bold text-orange-300"
                              : "text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          <span>{src.label}</span>
                          <span className="text-[10px] uppercase opacity-75">
                            {AUDIO_TYPE_LABELS[src.audioType]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {hlsLevels.length > 0 && (
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Qualidade HLS
                      </p>
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => handleQualitySelect(-1)}
                          className={`rounded-md px-2 py-1 text-xs ${
                            selectedQuality === -1
                              ? "bg-orange-500 font-bold text-white"
                              : "bg-white/5 text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          Auto
                        </button>
                        {hlsLevels.map((lvl) => (
                          <button
                            key={lvl.index}
                            type="button"
                            onClick={() => handleQualitySelect(lvl.index)}
                            className={`rounded-md px-2 py-1 text-xs ${
                              selectedQuality === lvl.index
                                ? "bg-orange-500 font-bold text-white"
                                : "bg-white/5 text-zinc-300 hover:bg-white/10"
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Velocidade
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => handleSpeedSelect(rate)}
                          className={`rounded-md px-2 py-1 text-xs ${
                            playbackRate === rate
                              ? "bg-orange-500 font-bold text-white"
                              : "bg-white/5 text-zinc-300 hover:bg-white/10"
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {pipSupported && (
              <button
                type="button"
                onClick={togglePiP}
                className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/15 hover:text-white"
                title="Picture-in-Picture"
              >
                <PictureInPicture2 className="h-5 w-5" />
              </button>
            )}

            {onToggleTheaterMode && (
              <button
                type="button"
                onClick={onToggleTheaterMode}
                className={`hidden rounded-lg p-1.5 transition hover:bg-white/15 lg:inline-flex ${
                  theaterMode ? "text-orange-400" : "text-zinc-300 hover:text-white"
                }`}
                title="Modo Teatro (T)"
              >
                <RectangleHorizontal className="h-5 w-5" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/15 hover:text-white"
              title="Tela cheia (F)"
            >
              {isFullscreen ? (
                <Minimize className="h-5 w-5" />
              ) : (
                <Maximize className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
