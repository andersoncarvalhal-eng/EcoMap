import "dotenv/config";

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";
import { migrationChecksums } from "./migration-checksums.js";

const MIGRATIONS_DIR = fileURLToPath(new URL("./migrations/", import.meta.url));
const MIGRATION_LOCK_ID = 2026112901;

async function runMigrations() {
  if (!pool) {
    throw new Error("DATABASE_URL não está configurada.");
  }

  const client = await pool.connect();
  let lockAcquired = false;

  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
    lockAcquired = true;

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((filename) => /^\d+_[a-z0-9_-]+\.sql$/i.test(filename))
      .sort();

    if (files.length === 0) {
      throw new Error("Nenhuma migração SQL foi encontrada.");
    }

    for (const filename of files) {
      const filePath = join(MIGRATIONS_DIR, filename);
      const sql = await readFile(filePath, "utf8");
      const { canonical, accepted } = migrationChecksums(sql);

      const result = await client.query(
        "SELECT checksum FROM schema_migrations WHERE filename = $1",
        [filename]
      );

      if (result.rowCount > 0) {
        if (!accepted.has(result.rows[0].checksum.trim())) {
          throw new Error(
            `A migração ${filename} já foi aplicada, mas seu conteúdo foi alterado. Crie uma nova migração em vez de editar a anterior.`
          );
        }

        console.log(`Já aplicada: ${filename}`);
        continue;
      }

      console.log(`Aplicando: ${filename}`);
      await client.query("BEGIN");

      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)",
          [filename, canonical]
        );
        await client.query("COMMIT");
        console.log(`Concluída: ${filename}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    console.log("Migrações concluídas com sucesso.");
  } finally {
    if (lockAcquired) {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
    }

    client.release();
    await pool.end();
  }
}

runMigrations().catch((error) => {
  console.error("Falha ao executar migrações:", error.message);
  process.exitCode = 1;
});
