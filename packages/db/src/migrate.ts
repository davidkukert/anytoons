import path from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sqlClient } from "./client";

async function runMigrations() {
  const migrationsFolder = path.resolve(import.meta.dir, "../drizzle");
  console.log(`🗄️  Aplicando migrações Drizzle de ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log("✅ Migrações aplicadas com sucesso!");
  await sqlClient.end();
}

runMigrations().catch((err) => {
  console.error("❌ Erro ao aplicar migrações:", err);
  process.exit(1);
});
