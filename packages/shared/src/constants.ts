export const MEDIA_TYPES = ["ANIME", "DONGHUA"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  ANIME: "Anime",
  DONGHUA: "Donghua",
};

export const TITLE_STATUSES = ["ONGOING", "COMPLETED", "UPCOMING", "HIATUS"] as const;
export type TitleStatus = (typeof TITLE_STATUSES)[number];

export const TITLE_STATUS_LABELS: Record<TitleStatus, string> = {
  ONGOING: "Em lançamento",
  COMPLETED: "Finalizado",
  UPCOMING: "Em breve",
  HIATUS: "Hiato",
};

export const AUDIO_TYPES = ["SUB", "DUB", "RAW"] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];

export const AUDIO_TYPE_LABELS: Record<AudioType, string> = {
  SUB: "Legendado",
  DUB: "Dublado",
  RAW: "Original",
};

export const VIDEO_FORMATS = ["HLS", "MP4"] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

export const SUBTITLE_FORMATS = ["VTT", "ASS"] as const;
export type SubtitleFormat = (typeof SUBTITLE_FORMATS)[number];

export interface SubtitleStylePreferences {
  fontSize: "sm" | "md" | "lg" | "xl";
  textColor: string;
  backgroundOpacity: number;
  bottomOffset: number;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStylePreferences = {
  fontSize: "md",
  textColor: "#ffffff",
  backgroundOpacity: 0.78,
  bottomOffset: 10,
};

export const AGE_RATINGS = ["L", "10", "12", "14", "16", "18"] as const;
export type AgeRating = (typeof AGE_RATINGS)[number];

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const MEDIA_JOB_STATUSES = [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
] as const;
export type MediaJobStatus = (typeof MEDIA_JOB_STATUSES)[number];

export const MEDIA_JOB_STATUS_LABELS: Record<MediaJobStatus, string> = {
  PENDING: "Na fila",
  PROCESSING: "Transcodificando",
  COMPLETED: "Concluído",
  FAILED: "Falhou",
};

export const MEDIA_UPLOAD_FOLDERS = [
  "posters",
  "banners",
  "thumbnails",
  "videos",
  "raw-videos",
  "subtitles",
] as const;
export type MediaUploadFolder = (typeof MEDIA_UPLOAD_FOLDERS)[number];

export const WATCHLIST_STATUSES = [
  "WATCHING",
  "PLAN_TO_WATCH",
  "COMPLETED",
  "ON_HOLD",
  "DROPPED",
] as const;
export type WatchlistStatus = (typeof WATCHLIST_STATUSES)[number];

export const WATCHLIST_STATUS_LABELS: Record<WatchlistStatus, string> = {
  WATCHING: "Assistindo",
  PLAN_TO_WATCH: "Quero ver",
  COMPLETED: "Concluído",
  ON_HOLD: "Em espera",
  DROPPED: "Dropado",
};

export const NOTIFICATION_TYPES = [
  "NEW_EPISODE",
  "COMMENT_REPLY",
  "SYSTEM",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const KIDS_ALLOWED_AGE_RATINGS = ["L", "10", "12"] as const;

export const WEEKDAYS = [
  { day: 0, label: "Domingo", short: "Dom" },
  { day: 1, label: "Segunda-feira", short: "Seg" },
  { day: 2, label: "Terça-feira", short: "Ter" },
  { day: 3, label: "Quarta-feira", short: "Qua" },
  { day: 4, label: "Quinta-feira", short: "Qui" },
  { day: 5, label: "Sexta-feira", short: "Sex" },
  { day: 6, label: "Sábado", short: "Sáb" },
] as const;

export const PROFILE_AVATARS = [
  {
    id: "kitsune",
    label: "Kitsune",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=Kitsune&backgroundColor=ff6b35",
  },
  {
    id: "dragon",
    label: "Dragão Celestial",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=LongShen&backgroundColor=7c3aed",
  },
  {
    id: "shinobi",
    label: "Shinobi",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=Shinobi&backgroundColor=0ea5e9",
  },
  {
    id: "cultivator",
    label: "Cultivador",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=XiaoYan&backgroundColor=10b981",
  },
  {
    id: "mecha",
    label: "Mecha Pilot",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=Mecha&backgroundColor=e11d48",
  },
  {
    id: "spirit",
    label: "Espírito Estelar",
    url: "https://api.dicebear.com/9.x/adventurer/svg?seed=StarSpirit&backgroundColor=f59e0b",
  },
] as const;

export const MAX_PROFILES_PER_ACCOUNT = 5;

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
