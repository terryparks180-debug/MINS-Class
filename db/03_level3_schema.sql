-- Music Man - Prototype 3
-- db/03_level3_schema.sql
-- Level 3 data model changes on top of the Prototype 2 schema (db/01_schema.sql).
-- Safe to run on a database that already has the Prototype 2 tables:
-- all statements are idempotent (IF NOT EXISTS / guarded ALTERs).
--
-- IMPORTANT BUILDER DECISION:
-- Authentication requirements are unresolved in the Level 3 Specification.
-- This migration enables Row Level Security with permissive policies so the
-- public Prototype 3 frontend can read/write demo data with the anon key.
-- This is a TEMPORARY PROTOTYPE LIMITATION and must be revisited before any
-- real deployment with real users.

-- ---------------------------------------------------------------------------
-- PracticeSetting: split tempo into playback rate vs metronome BPM and add
-- meter / toggle fields required by the Level 3 model.
-- NOTE: playback_rate_percent and metronome_bpm are DIFFERENT concepts.
-- Do NOT map an old tempo_bpm value into both.
-- ---------------------------------------------------------------------------

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS playback_rate_percent NUMERIC
        CHECK (playback_rate_percent > 0);

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS metronome_bpm INTEGER
        CHECK (metronome_bpm IS NULL OR metronome_bpm > 0);

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS beats_per_bar INTEGER
        CHECK (beats_per_bar IS NULL OR beats_per_bar > 0);

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS beat_unit INTEGER
        CHECK (beat_unit IS NULL OR beat_unit > 0);

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS metronome_enabled BOOLEAN
        NOT NULL DEFAULT FALSE;

ALTER TABLE "PracticeSetting"
    ADD COLUMN IF NOT EXISTS loop_enabled BOOLEAN
        NOT NULL DEFAULT FALSE;

-- The Prototype 2 tempo_bpm column is superseded by playback_rate_percent.
-- It is intentionally LEFT IN PLACE (not dropped, not copied) so historical
-- Prototype 2 data is preserved. New Prototype 3 code only reads/writes
-- playback_rate_percent.

-- One practice setting row per song so the frontend can upsert safely.
CREATE UNIQUE INDEX IF NOT EXISTS practice_setting_song_id_key
    ON "PracticeSetting" (song_id);

-- ---------------------------------------------------------------------------
-- Setlist: autoplay toggle (US08)
-- ---------------------------------------------------------------------------

ALTER TABLE "Setlist"
    ADD COLUMN IF NOT EXISTS autoplay_enabled BOOLEAN
        NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- Row Level Security (temporary demo-safe policies)
-- ---------------------------------------------------------------------------

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Song" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PracticeSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Setlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SetlistSong" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShareRecord" ENABLE ROW LEVEL SECURITY;

-- Drop and recreate so the script is re-runnable.
DO $$
DECLARE
    t TEXT;
    tbls TEXT[] := ARRAY['User','Song','PracticeSetting','Setlist','SetlistSong','ShareRecord'];
BEGIN
    FOREACH t IN ARRAY tbls LOOP
        EXECUTE format('DROP POLICY IF EXISTS "anon_select_%s" ON %I', t, t);
        EXECUTE format('DROP POLICY IF EXISTS "anon_insert_%s" ON %I', t, t);
        EXECUTE format('DROP POLICY IF EXISTS "anon_update_%s" ON %I', t, t);
        EXECUTE format('DROP POLICY IF EXISTS "anon_delete_%s" ON %I', t, t);

        EXECUTE format(
            'CREATE POLICY "anon_select_%s" ON %I FOR SELECT TO anon USING (true)', t, t);
        EXECUTE format(
            'CREATE POLICY "anon_insert_%s" ON %I FOR INSERT TO anon WITH CHECK (true)', t, t);
        EXECUTE format(
            'CREATE POLICY "anon_update_%s" ON %I FOR UPDATE TO anon USING (true) WITH CHECK (true)', t, t);
        EXECUTE format(
            'CREATE POLICY "anon_delete_%s" ON %I FOR DELETE TO anon USING (true)', t, t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- Supabase Storage bucket for imported audio (optional but recommended).
-- If storage integration is not used, Song.audio_file_path simply stores the
-- original file name and playback uses locally held audio data.
-- ---------------------------------------------------------------------------
-- Create the bucket once in the Supabase dashboard (Storage > New bucket,
-- name: "audio", public: true) or via the Storage API. Buckets cannot be
-- created from plain SQL migrations.
