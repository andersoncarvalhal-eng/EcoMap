
import pg from "pg";

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

export const isDatabaseConfigured = Boolean(connectionString);

export const pool = connectionString
  ? new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    })
  : null;

export async function checkDatabaseConnection() {
  if (!pool) {
    return "not_configured";
  }

  await pool.query("SELECT 1");

  return "connected";
}
