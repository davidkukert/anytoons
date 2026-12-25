import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const mediaTypeEnum = pgEnum("media_type", ["ANIME", "DONGHUA"]);
export const titleStatusEnum = pgEnum("title_status", [
  "ONGOING",
  "COMPLETED",
  "UPCOMING",
  "HIATUS",
]);
export const audioTypeEnum = pgEnum("audio_type", ["SUB", "DUB", "RAW"]);
export const videoFormatEnum = pgEnum("video_format", ["HLS", "MP4"]);
export const subtitleFormatEnum = pgEnum("subtitle_format", ["VTT", "ASS"]);

export const genres = pgTable("genres", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull().unique(),
  description: text("description"),
});

export const titles = pgTable(
  "titles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    anilistId: integer("anilist_id").unique(),
    title: text("title").notNull(),
    originalTitle: text("original_title"),
    type: mediaTypeEnum("type").notNull(),
    status: titleStatusEnum("status").notNull().default("ONGOING"),
    synopsis: text("synopsis").notNull(),
    posterUrl: text("poster_url").notNull(),
    bannerUrl: text("banner_url").notNull(),
    trailerUrl: text("trailer_url"),
    releaseYear: integer("release_year").notNull(),
    studio: text("studio"),
    country: text("country").notNull().default("JP"),
    ageRating: text("age_rating").notNull().default("14"),
    featured: boolean("featured").notNull().default(false),
    featuredOrder: integer("featured_order").notNull().default(0),
    averageRating: real("average_rating").notNull().default(0),
    ratingsCount: integer("ratings_count").notNull().default(0),
    viewsCount: integer("views_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("titles_type_idx").on(table.type),
    index("titles_status_idx").on(table.status),
    index("titles_release_year_idx").on(table.releaseYear),
    index("titles_featured_idx").on(table.featured, table.featuredOrder),
  ]
);

export const titleGenres = pgTable(
  "title_genres",
  {
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.titleId, table.genreId] })]
);

export const seasons = pgTable(
  "seasons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    seasonNumber: integer("season_number").notNull(),
    name: text("name").notNull(),
    synopsis: text("synopsis"),
    posterUrl: text("poster_url"),
    releaseYear: integer("release_year"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("seasons_title_number_uidx").on(table.titleId, table.seasonNumber),
  ]
);

export const episodes = pgTable(
  "episodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    title: text("title").notNull(),
    synopsis: text("synopsis"),
    thumbnailUrl: text("thumbnail_url"),
    durationSeconds: integer("duration_seconds").notNull().default(1440),
    introStartSeconds: integer("intro_start_seconds"),
    introEndSeconds: integer("intro_end_seconds"),
    airDate: text("air_date"),
    viewsCount: integer("views_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("episodes_season_number_uidx").on(table.seasonId, table.episodeNumber),
    index("episodes_title_id_idx").on(table.titleId),
  ]
);

export const episodeSources = pgTable(
  "episode_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    quality: text("quality").notNull().default("Auto"),
    format: videoFormatEnum("format").notNull().default("HLS"),
    audioType: audioTypeEnum("audio_type").notNull().default("SUB"),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("episode_sources_episode_id_idx").on(table.episodeId)]
);

export const episodeSubtitles = pgTable(
  "episode_subtitles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    languageCode: text("language_code").notNull(),
    label: text("label").notNull(),
    format: subtitleFormatEnum("format").notNull().default("VTT"),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("episode_subtitles_episode_id_idx").on(table.episodeId)]
);

export const scheduleEntries = pgTable(
  "schedule_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(),
    airTime: text("air_time").notNull().default("12:00"),
    nextEpisodeNumber: integer("next_episode_number"),
    note: text("note"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("schedule_entries_day_active_idx").on(table.dayOfWeek, table.active),
    index("schedule_entries_title_id_idx").on(table.titleId),
  ]
);
