import { readFile } from "node:fs/promises";
import pg from "pg";
import { URL_ADMIN } from "./base.js";

const lire = (chemin: string) => readFile(new URL(chemin, import.meta.url), "utf8");

/**
 * Rebuilds the test database from scratch: schema, read-only role, fixtures.
 * Runs once before the whole suite.
 */
export default async function preparerBase(): Promise<void> {
  const admin = new pg.Client({ connectionString: URL_ADMIN });
  await admin.connect();
  try {
    await admin.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await admin.query(await lire("../sql/schema.sql"));
    await admin.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'atelier_mcp') THEN
          CREATE ROLE atelier_mcp LOGIN PASSWORD 'atelier_mcp';
        END IF;
      END $$;`);
    await admin.query(await lire("../sql/droits-lecture-seule.sql"));
    await admin.query(await lire("./donnees.sql"));
  } finally {
    await admin.end();
  }
}
