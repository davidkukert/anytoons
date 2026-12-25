import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://anytoons:anytoons_dev@localhost:5432/anytoons",
  },
  verbose: true,
  strict: false,
});
