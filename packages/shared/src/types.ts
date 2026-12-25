import type {
  AgeRating,
  AudioType,
  MediaJobStatus,
  MediaType,
  TitleStatus,
  UserRole,
  VideoFormat,
} from "./constants";

export interface GenreDTO {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
}

export interface TitleSummaryDTO {
  id: string;
  slug: string;
  title: string;
  originalTitle: string | null;
  type: MediaType;
  status: TitleStatus;
  synopsis: string;
  posterUrl: string;
  bannerUrl: string;
  releaseYear: number;
  studio: string | null;
  country: string;
  ageRating: AgeRating | string;
  featured: boolean;
  averageRating: number;
  ratingsCount: number;
  viewsCount: number;
  genres: GenreDTO[];
  episodesCount?: number;
  firstEpisodeId?: string | null;
}

export interface EpisodeSourceDTO {
  id: string;
  label: string;
  quality: string;
  format: VideoFormat;
  audioType: AudioType;
  url: string;
  storageKey?: string | null;
  isDefault: boolean;
}

export interface EpisodeSubtitleDTO {
  id: string;
  languageCode: string;
  label: string;
  url: string;
  storageKey?: string | null;
  isDefault: boolean;
}

export interface EpisodeSummaryDTO {
  id: string;
  titleId: string;
  seasonId: string;
  episodeNumber: number;
  title: string;
  synopsis: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  introStartSeconds: number | null;
  introEndSeconds: number | null;
  airDate: string | null;
  viewsCount: number;
  progressSeconds?: number;
  completed?: boolean;
}

export interface SeasonWithEpisodesDTO {
  id: string;
  titleId: string;
  seasonNumber: number;
  name: string;
  synopsis: string | null;
  posterUrl: string | null;
  releaseYear: number | null;
  episodes: EpisodeSummaryDTO[];
}

export interface TitleDetailDTO extends TitleSummaryDTO {
  trailerUrl: string | null;
  seasons: SeasonWithEpisodesDTO[];
  inWatchlist?: boolean;
  userRating?: {
    score: number;
    review: string | null;
  } | null;
  resumeEpisode?: {
    episodeId: string;
    seasonNumber: number;
    episodeNumber: number;
    progressSeconds: number;
    durationSeconds: number;
  } | null;
}

export interface EpisodePlaybackDTO {
  episode: EpisodeSummaryDTO & {
    seasonNumber: number;
    seasonName: string;
    sources: EpisodeSourceDTO[];
    subtitles: EpisodeSubtitleDTO[];
  };
  title: {
    id: string;
    slug: string;
    title: string;
    type: MediaType;
    posterUrl: string;
    bannerUrl: string;
  };
  seasonEpisodes: EpisodeSummaryDTO[];
  previousEpisodeId: string | null;
  nextEpisodeId: string | null;
  watchProgress: {
    progressSeconds: number;
    durationSeconds: number;
    completed: boolean;
  } | null;
}

export interface ProfileDTO {
  id: string;
  userId: string;
  name: string;
  avatarUrl: string;
  isKids: boolean;
  preferredLanguage: string;
  autoplayNext: boolean;
  createdAt: string;
}

export interface ContinueWatchingItemDTO {
  episodeId: string;
  titleId: string;
  titleSlug: string;
  titleName: string;
  titleType: MediaType;
  posterUrl: string;
  thumbnailUrl: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
  lastWatchedAt: string;
}

export interface CommentDTO {
  id: string;
  episodeId: string;
  parentId: string | null;
  content: string;
  isSpoiler: boolean;
  likesCount: number;
  createdAt: string;
  profile: {
    id: string;
    name: string;
    avatarUrl: string;
  };
  replies?: CommentDTO[];
}

export interface TitleRatingDTO {
  id: string;
  score: number;
  review: string | null;
  createdAt: string;
  profile: {
    id: string;
    name: string;
    avatarUrl: string;
  };
}

export interface HomeFeedDTO {
  featured: TitleSummaryDTO[];
  trendingAnimes: TitleSummaryDTO[];
  trendingDonghuas: TitleSummaryDTO[];
  recentlyUpdated: TitleSummaryDTO[];
  topRated: TitleSummaryDTO[];
  genres: GenreDTO[];
}

export interface CatalogResponseDTO {
  items: TitleSummaryDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
}

export interface AdminStatsDTO {
  titlesCount: number;
  animesCount: number;
  donghuasCount: number;
  episodesCount: number;
  usersCount: number;
  commentsCount: number;
  totalViews: number;
  pendingJobsCount?: number;
}

export interface StorageStatusDTO {
  configured: boolean;
  endpoint: string;
  bucket: string;
  publicUrl: string;
}

export interface PresignResponseDTO {
  configured: boolean;
  key: string;
  uploadUrl: string | null;
  publicUrl: string;
  message?: string;
}

export interface MediaJobDTO {
  id: string;
  episodeId: string;
  episodeNumber: number;
  episodeTitle: string;
  seasonNumber: number;
  titleId: string;
  titleName: string;
  titleSlug: string;
  rawStorageKey: string;
  sourceLabel: string;
  audioType: AudioType;
  status: MediaJobStatus;
  progressPercent: number;
  currentStep: string;
  outputPlaylistUrl: string | null;
  outputThumbnailUrl: string | null;
  outputMetadata: {
    durationSeconds?: number;
    sourceWidth?: number;
    sourceHeight?: number;
    renditions?: {
      name: string;
      height: number;
      bitrateKbps: number;
      playlistKey: string;
    }[];
    segmentCount?: number;
  } | null;
  errorMessage: string | null;
  attempts: number;
  maxAttempts: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
