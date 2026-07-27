-- AlterTable Additive: AI Explore Phase-2 tables

CREATE TABLE IF NOT EXISTS "exploration_sessions" (
    "id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "category" TEXT,
    "stop_reason" TEXT,
    "goals" JSONB NOT NULL DEFAULT '[]',
    "report_json" JSONB,
    "bug_count" INTEGER NOT NULL DEFAULT 0,
    "actions_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exploration_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "exploration_sessions_job_id_key" ON "exploration_sessions"("job_id");
CREATE INDEX IF NOT EXISTS "exploration_sessions_created_at_idx" ON "exploration_sessions"("created_at");

CREATE TABLE IF NOT EXISTS "exploration_bugs" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "module" TEXT,
    "steps" JSONB NOT NULL DEFAULT '[]',
    "expected" TEXT,
    "actual" TEXT,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exploration_bugs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "exploration_bugs_session_id_idx" ON "exploration_bugs"("session_id");

DO $$ BEGIN
  ALTER TABLE "exploration_bugs" ADD CONSTRAINT "exploration_bugs_session_id_fkey"
    FOREIGN KEY ("session_id") REFERENCES "exploration_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
