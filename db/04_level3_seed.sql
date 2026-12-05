-- Music Man - Prototype 3
-- db/04_level3_seed.sql
-- Seeds ONE demo user (authentication is unresolved) plus sample songs,
-- practice settings, setlists, and a share record so all three live-data
-- views have content on a fresh database.
-- Safe to re-run: uses ON CONFLICT where possible.

BEGIN;

-- 1. Demo user (single seeded user because auth is unresolved)
INSERT INTO "User" (user_id, display_name, email)
VALUES ('10000000-0000-4000-8000-0000000000aa',
        'Demo Musician', 'demo@musicman.local')
ON CONFLICT (user_id) DO NOTHING;

-- 2. Sample songs (audio_file_path is a placeholder filename; these seed
--    songs have no playable audio in Prototype 3 - import your own audio)
INSERT INTO "Song" (song_id, owner_user_id, title, artist, audio_file_path)
VALUES
('20000000-0000-4000-8000-0000000000a1',
 '10000000-0000-4000-8000-0000000000aa',
 'Morning Practice', 'Demo Musician', 'demo/morning-practice.mp3'),
('20000000-0000-4000-8000-0000000000a2',
 '10000000-0000-4000-8000-0000000000aa',
 'Evening Groove', 'Demo Musician', 'demo/evening-groove.mp3'),
('20000000-0000-4000-8000-0000000000a3',
 '10000000-0000-4000-8000-0000000000aa',
 'Weekend Jam', 'Demo Musician', 'demo/weekend-jam.mp3')
ON CONFLICT (song_id) DO NOTHING;

-- 3. Practice settings (Level 3 fields: playback rate vs metronome BPM are
--    intentionally different values)
INSERT INTO "PracticeSetting"
(setting_id, song_id,
 playback_rate_percent, metronome_bpm,
 beats_per_bar, beat_unit,
 loop_start_seconds, loop_end_seconds,
 count_in_beats, metronome_enabled, loop_enabled)
VALUES
('30000000-0000-4000-8000-0000000000a1',
 '20000000-0000-4000-8000-0000000000a1',
 100, 90, 4, 4, 10, 30, 4, TRUE, FALSE),
('30000000-0000-4000-8000-0000000000a2',
 '20000000-0000-4000-8000-0000000000a2',
 110, 120, 3, 4, 15, 45, 4, FALSE, TRUE),
('30000000-0000-4000-8000-0000000000a3',
 '20000000-0000-4000-8000-0000000000a3',
 90, 75, 6, 8, 5, 25, 2, TRUE, TRUE)
ON CONFLICT (setting_id) DO NOTHING;

-- 4. Setlists (one with autoplay enabled for demo purposes)
INSERT INTO "Setlist"
(setlist_id, owner_user_id, name, autoplay_enabled)
VALUES
('40000000-0000-4000-8000-0000000000a1',
 '10000000-0000-4000-8000-0000000000aa',
 'Demo Practice Set', FALSE),
('40000000-0000-4000-8000-0000000000a2',
 '10000000-0000-4000-8000-0000000000aa',
 'Demo Performance Set', TRUE)
ON CONFLICT (setlist_id) DO NOTHING;

-- 5. Setlist songs (ordered)
INSERT INTO "SetlistSong"
(setlist_song_id, setlist_id, song_id, position, transition_note)
VALUES
('50000000-0000-4000-8000-0000000000a1',
 '40000000-0000-4000-8000-0000000000a1',
 '20000000-0000-4000-8000-0000000000a1', 1, NULL),
('50000000-0000-4000-8000-0000000000a2',
 '40000000-0000-4000-8000-0000000000a1',
 '20000000-0000-4000-8000-0000000000a2', 2, 'Gentle transition'),
('50000000-0000-4000-8000-0000000000a3',
 '40000000-0000-4000-8000-0000000000a2',
 '20000000-0000-4000-8000-0000000000a2', 1, NULL),
('50000000-0000-4000-8000-0000000000a4',
 '40000000-0000-4000-8000-0000000000a2',
 '20000000-0000-4000-8000-0000000000a3', 2, NULL)
ON CONFLICT (setlist_song_id) DO NOTHING;

-- 6. Share record (minimal prototype-safe sharing representation)
INSERT INTO "ShareRecord"
(share_id, owner_user_id, song_id, share_token, created_at)
VALUES
('60000000-0000-4000-8000-0000000000a1',
 '10000000-0000-4000-8000-0000000000aa',
 '20000000-0000-4000-8000-0000000000a1',
 'demo-share-morning-practice', NOW())
ON CONFLICT (share_id) DO NOTHING;

COMMIT;
