import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __atfPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __atfSchemaReady: Promise<void> | undefined;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  if (url.includes("ep-example") || url.includes("user:password@")) return false;
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export function getPgPool(): Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || !isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not configured with a live Neon Postgres connection string.");
  }

  if (!globalThis.__atfPgPool) {
    globalThis.__atfPgPool = new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 12_000,
    });
    globalThis.__atfPgPool.on("error", err => console.error("Idle database connection closed", err.message));
  }

  return globalThis.__atfPgPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  return drizzle(getPgPool(), { schema });
}

/**
 * Idempotently ensures the application tables exist in Neon Lakebase Postgres.
 * Safe to run alongside `npm run db:push` (Drizzle Kit).
 */
export async function ensureDatabaseSchema(): Promise<void> {
  if (!isDatabaseConfigured()) return;

  if (!globalThis.__atfSchemaReady) {
    globalThis.__atfSchemaReady = (async () => {
      const pool = getPgPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS atf_user_preferences (
          user_id TEXT PRIMARY KEY,
          ai_mode TEXT NOT NULL DEFAULT 'partial',
          daily_focus_goal_minutes INTEGER NOT NULL DEFAULT 180,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS atf_task_lists (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT '#C85A32',
          icon TEXT NOT NULL DEFAULT 'folder',
          position INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        ALTER TABLE atf_task_lists ADD COLUMN IF NOT EXISTS task_order JSONB NOT NULL DEFAULT '[]'::jsonb;
        CREATE TABLE IF NOT EXISTS atf_list_shares (
          list_id TEXT NOT NULL REFERENCES atf_task_lists(id) ON DELETE CASCADE,
          email TEXT NOT NULL,
          PRIMARY KEY(list_id, email)
        );
        CREATE INDEX IF NOT EXISTS atf_task_lists_user_idx ON atf_task_lists (user_id);

        CREATE TABLE IF NOT EXISTS atf_tasks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          list_id TEXT,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          priority TEXT NOT NULL DEFAULT 'medium',
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          pinned_today BOOLEAN NOT NULL DEFAULT FALSE,
          due_date TEXT,
          estimated_minutes INTEGER,
          tags JSONB NOT NULL DEFAULT '[]'::jsonb,
          ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS atf_tasks_user_idx ON atf_tasks (user_id);
        CREATE INDEX IF NOT EXISTS atf_tasks_user_completed_idx ON atf_tasks (user_id, completed);

        CREATE TABLE IF NOT EXISTS atf_subtasks (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES atf_tasks(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          position INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS atf_subtasks_task_idx ON atf_subtasks (task_id);
        CREATE INDEX IF NOT EXISTS atf_subtasks_user_idx ON atf_subtasks (user_id);
      `);
    })().catch((err) => {
      globalThis.__atfSchemaReady = undefined;
      throw err;
    });
  }

  return globalThis.__atfSchemaReady;
}
