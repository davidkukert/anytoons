import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { SubtitleStylePreferences } from "@anytoons/shared";
import { user } from "./auth";

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    avatarUrl: text("avatar_url").notNull(),
    isKids: boolean("is_kids").notNull().default(false),
    preferredLanguage: text("preferred_language").notNull().default("pt-BR"),
    autoplayNext: boolean("autoplay_next").notNull().default(true),
    subtitleStyle: jsonb("subtitle_style").$type<SubtitleStylePreferences | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("profiles_user_id_idx").on(table.userId)]
);
