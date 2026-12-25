"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  FastForward,
  Maximize,
  Minimize,
  Pause,
  Play,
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
  formatDuration,
  type EpisodeSourceDTO,
  type EpisodeSubtitleDTO,
} from "@anytoons/shared";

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
  onProgressSync,
  onNextEpisode,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastSyncRef = useRef<number>(0);
  const restoredProgressRef = useRef<boolean>(false);

  const defaultSource = sources.find((s) => s.isDefault) ?? sources[0] ?? null;
  const [selectedSourceId, setSelectedSourceId] = useState<string>(defaultSource?.id ?? "");
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string>(
    subtitles.find((s) => s.isDefault)?.id ?? "off"
  );

  const [hlsLevels, setHlsLevels] = useState<HlsQualityLevel[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1); // -1 = Auto
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [openMenu, setOpenMenu] = useState<"settings" | "subtitles" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);

  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSource =
    sources.find((s) => s.id === selectedSourceId) ?? defaultSource;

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

  // Sync active subtitle track on the HTMLVideoElement
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const applyTracks = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        const track = video.textTracks[i];
        const matchingSub = subtitles[i];
        if (matchingSub && matchingSub.id === selectedSubtitleId) {
          track.mode = "showing";
        } else {
          track.mode = "disabled";
        }
      }
    };

    applyTracks();
    const timer = setTimeout(applyTracks, 350);
    return () => clearTimeout(timer);
  }, [selectedSubtitleId, subtitles, currentSource]);

  // Next episode countdown
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      onNextEpisode?.();
      return;
    }
    const id = setTimeout(() => setNextCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [nextCountdown, onNextEpisode]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(
      0,
      Math.min(video.duration || 0, video.currentTime + delta)
    );
  }, []);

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
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [togglePlay, seekBy, toggleMute, toggleFullscreen]);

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

  const showSkipIntro =
    introStartSeconds !== null &&
    introStartSeconds !== undefined &&
    introEndSeconds !== null &&
    introEndSeconds !== undefined &&
    currentTime >= introStartSeconds &&
    currentTime < introEndSeconds;

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        if (isPlaying && !openMenu) setShowControls(false);
      }}
      className="group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl select-none"
    >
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
        onPlay={() => {
          setIsPlaying(true);
          setNextCountdown(null);
        }}
        onPause={(e) => {
          setIsPlaying(false);
          const v = e.currentTarget;
          if (onProgressSync && v.duration > 0) {
            onProgressSync(v.currentTime, v.duration);
          }
        }}
        onEnded={(e) => {
          setIsPlaying(false);
          const v = e.currentTarget;
          if (onProgressSync && v.duration > 0) {
            onProgressSync(v.duration, v.duration, true);
          }
          if (nextEpisodeId && autoplayNext && onNextEpisode) {
            setNextCountdown(6);
          }
        }}
        className="h-full w-full cursor-pointer object-contain"
      >
        {subtitles.map((sub) => (
          <track
            key={sub.id}
            kind="subtitles"
            src={sub.url}
            srcLang={sub.languageCode}
            label={sub.label}
            default={sub.id === selectedSubtitleId}
          />
        ))}
      </video>

      {/* Error banner */}
      {errorMsg && (
        <div className="absolute inset-x-4 top-4 rounded-xl border border-rose-500/40 bg-rose-950/85 px-4 py-3 text-sm text-rose-100 backdrop-blur-md">
          {errorMsg}
        </div>
      )}

      {/* Center Play Overlay when paused */}
      {!isPlaying && !errorMsg && (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-500/90 text-white shadow-2xl shadow-orange-500/40 backdrop-blur-sm transition hover:scale-110 hover:bg-orange-500"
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
            if (videoRef.current) videoRef.current.currentTime = introEndSeconds;
          }}
          className="absolute bottom-24 right-5 flex items-center gap-2 rounded-xl border border-white/25 bg-black/80 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-orange-500"
        >
          <FastForward className="h-4 w-4" />
          Pular abertura
        </button>
      )}

      {/* Auto-next episode banner */}
      {nextCountdown !== null && nextEpisodeId && onNextEpisode && (
        <div className="absolute bottom-24 right-5 flex items-center gap-3 rounded-2xl border border-orange-500/40 bg-[#12121a]/95 p-4 shadow-2xl backdrop-blur-md">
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
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pb-3 pt-12 transition-opacity duration-300 ${
          showControls || !isPlaying ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {/* Title bar top left inside controls */}
        <div className="mb-2 flex items-center justify-between text-xs text-zinc-300">
          <span className="line-clamp-1 font-semibold">{title}</span>
          {currentSource && (
            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
              {currentSource.format} • {AUDIO_TYPE_LABELS[currentSource.audioType]}
            </span>
          )}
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
              if (videoRef.current) videoRef.current.currentTime = val;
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

          {/* Right controls: Subtitles, Settings, Fullscreen */}
          <div className="relative flex items-center gap-1.5">
            {/* Subtitles button */}
            {subtitles.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenu((m) => (m === "subtitles" ? null : "subtitles"))
                  }
                  className={`rounded-lg p-1.5 transition hover:bg-white/15 ${
                    selectedSubtitleId !== "off" ? "text-orange-400" : "text-zinc-300"
                  }`}
                  title="Legendas"
                >
                  <Subtitles className="h-5 w-5" />
                </button>
                {openMenu === "subtitles" && (
                  <div className="absolute bottom-11 right-0 z-30 w-48 rounded-xl border border-white/15 bg-[#12121a]/95 p-2 shadow-2xl backdrop-blur-xl">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Legendas
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubtitleId("off");
                        setOpenMenu(null);
                      }}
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
                        onClick={() => {
                          setSelectedSubtitleId(sub.id);
                          setOpenMenu(null);
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          selectedSubtitleId === sub.id
                            ? "bg-orange-500/20 font-bold text-orange-300"
                            : "text-zinc-300 hover:bg-white/10"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Settings button (Source, HLS Quality, Speed) */}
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
                  {/* Sources */}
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

                  {/* HLS Qualities */}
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

                  {/* Playback Speed */}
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

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-white/15 hover:text-white"
              title="Tela cheia"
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
