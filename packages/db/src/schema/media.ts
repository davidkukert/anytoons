import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { audioTypeEnum, episodes } from "./catalog";

export const mediaJobStatusEnum = pgEnum("media_job_status", [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
]);

export interface MediaJobOutputMetadata {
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
}

export const mediaJobs = pgTable(
  "media_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    rawStorageKey: text("raw_storage_key").notNull(),
    sourceLabel: text("source_label").notNull().default("HLS Adaptativo"),
    audioType: audioTypeEnum("audio_type").notNull().default("SUB"),
    status: mediaJobStatusEnum("status").notNull().default("PENDING"),
    progressPercent: integer("progress_percent").notNull().default(0),
    currentStep: text("current_step").notNull().default("Aguardando worker"),
    outputPlaylistUrl: text("output_playlist_url"),
    outputThumbnailUrl: text("output_thumbnail_url"),
    outputMetadata: jsonb("output_metadata").$type<MediaJobOutputMetadata | null>(),
    errorMessage: text("error_message"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("media_jobs_status_created_idx").on(table.status, table.createdAt),
    index("media_jobs_episode_id_idx").on(table.episodeId),
  ]
);
