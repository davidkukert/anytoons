import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, profiles, user, session, account, verification } from "@anytoons/db";
import { PROFILE_AVATARS } from "@anytoons/shared";
import { env } from "../env";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.WEB_URL, env.API_URL],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "user",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          try {
            await db.insert(profiles).values({
              userId: createdUser.id,
              name: createdUser.name?.split(" ")[0] || "Principal",
              avatarUrl: PROFILE_AVATARS[0].url,
              isKids: false,
            });
          } catch (error) {
            console.error("Failed to create default profile for user:", error);
          }
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;
