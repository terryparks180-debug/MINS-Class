# Music Man — Prototype 3

A React web application for musicians to practice and perform along with
recorded audio, with looping, tempo control, a metronome, setlists, and
cloud-persisted practice settings.

- **Client:** Hunter S. La Rocque
- **Analyst:** William R. Nitto
- **Builder:** Terry Parks
- **Course:** MINS 350 — Fall 2026
- **Repository:** https://github.com/terryparks180-debug/MINS-Class (branch: `master`)

> **Prototype 3 status:** All code is complete and verified locally
> (lint, tests, production build). Live Supabase and AWS deployment require
> manual account steps — see [Manual Steps Required](#manual-steps-required).

---

## System Description

Music Man helps practicing and performing musicians work with recorded audio
without constantly reaching for playback controls. A musician imports an
audio file, sets loop points, adjusts playback speed, uses a metronome with
count-in, saves practice settings, organizes songs into setlists, and can
share practice configurations.

## Main Functionality (Level 3 User Stories)

| Story | Feature | Status |
|-------|---------|--------|
| US01 | Import Audio | Implemented (file → Song row in Supabase) |
| US02 | Section Looping | Implemented (0.1s slider steps, arrow-key adjustable) |
| US03 | Tempo Control | Implemented (50–150%, 1% arrow-key steps) |
| US04 | Metronome | Implemented (BPM + time signatures 3/4, 4/4, 5/4, 7/8) |
| US05 | Count-In | Implemented (per-song beat count, metronome BPM timing) |
| US06 | Save/Modify Songs | Implemented (PracticeSetting rows in Supabase) |
| US07 | Setlists | Implemented (create/add/remove/reorder, live Supabase) |
| US08 | Autoplay | Implemented (per-setlist ON/OFF toggle, persisted) |
| US09 | Search/Browse | Implemented (searches live Supabase song library) |
| US10 | Sharing | Partial (clipboard config export; ShareRecord table exists) |
| US11 | Precise Sliders | Implemented (native arrow-key support + visible focus) |
| US12 | Keyboard Playback | Implemented (Spacebar Play/Pause, input-safe) |

## Prototype 3 Architecture

```text
React + Vite frontend (AWS Amplify hosting)
        │  anon key only (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
        ▼
Supabase PostgreSQL ── User, Song, PracticeSetting,
        │             Setlist, SetlistSong, ShareRecord
        ▼
AWS Lambda + API Gateway ── POST /validate-practice-settings
        (independent API, Serverless Framework, serverless/)
```

The frontend talks **directly to Supabase** with the public anon key
(Row Level Security enabled — see Builder Decisions). The Express API in
`api/` is the Prototype 2 local backend, retained for reference; it is not
required for Prototype 3.

## Technology Stack

- **Frontend:** React 18, Vite 5, plain CSS
- **Database:** Supabase (PostgreSQL) via `@supabase/supabase-js`
- **Independent API:** AWS Lambda (Node.js 22) + API Gateway via Serverless Framework v3
- **Audio:** Web Audio API (decode + schedule, playback-rate, looping)
- **Persistence fallback:** localStorage (offline/dev only)
- **Tests:** Vitest + React Testing Library
- **CI:** GitHub Actions, Node 22

## Public URLs

| Resource | URL | Status |
|----------|-----|--------|
| Frontend (AWS Amplify) | _pending deployment — see Manual Steps_ | INCOMPLETE |
| API (API Gateway) | _pending deployment — see Manual Steps_ | INCOMPLETE |
| Supabase | _project URL in `.env.local` (not committed)_ | INCOMPLETE |

## Supabase Usage

Schema migrations (run in the Supabase SQL Editor, in order):

1. `db/01_schema.sql` — base Prototype 2 tables
2. `db/02_seed.sql` — Prototype 2 sample data (optional)
3. `db/03_level3_schema.sql` — Level 3 columns, unique index, RLS policies
4. `db/04_level3_seed.sql` — one demo user + sample songs/setlists

The app uses **one seeded demo user** because authentication requirements
remain unresolved in the Level 3 Specification. The frontend performs real
CRUD against all six tables.

## Live Data Views

- **Library** — fetches `Song` + `PracticeSetting`; import creates `Song`
  (+ initial `PracticeSetting`); settings changes upsert `PracticeSetting`;
  delete removes dependent rows then the `Song`.
- **Browse** — fetches the same `Song` rows; searches title **and** artist;
  selecting a result loads it into the shared Player.
- **Setlists** — fetches `Setlist` + `SetlistSong` + `Song`; supports
  create, rename data, add/remove/reorder songs (position column), delete,
  and the persisted `autoplay_enabled` toggle.

## Local Development Setup

```bash
git clone https://github.com/terryparks180-debug/MINS-Class.git
cd MINS-Class
npm install
cp .env.example .env.local   # then fill in VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:5173
```

Without Supabase env vars the app still runs and falls back to localStorage
(useful for tests), but no live data is shown.

### Required environment variables

| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/publishable key (safe for frontend) |
| `VITE_VALIDATE_API_URL` | Optional; base URL of deployed Lambda API |

Never commit `.env*` files or any service-role key.

## Commands

```bash
npm install          # install dependencies
npm run dev          # dev server
npm run lint         # ESLint
npm test -- --run    # Vitest (single run)
npm run build        # production build → dist/
npm run preview      # preview production build
```

Lambda API (optional local check):

```bash
cd serverless && npm install && node handler.js
```

## Demo Instructions

1. Open the app (Amplify URL or `npm run dev`).
2. **Library** — click *Import Audio*, choose an audio file. The song is
   saved to Supabase and selected automatically.
3. In the Player: enable **Loop**, focus a loop slider and press
   **Arrow Left/Right** (0.1 s steps); adjust **Tempo** with arrows (1%
   steps); press **Space** to play/pause. Click the Browse search box and
   press Space — it types a space, it does not toggle playback.
4. **Metronome** panel (top-right): change BPM (arrow keys = 1 BPM) and the
   **Time** signature (3/4, 4/4, 5/4, 7/8). Beat dots match beats-per-bar.
5. Change settings, switch songs, reload — saved `PracticeSetting` values
   reload from Supabase.
6. **Setlists** — create a setlist, add songs, reorder with ↑/↓, toggle
   **Autoplay ON**, press *Play Next Song*. With autoplay ON the next song
   starts when the current one ends; looping takes precedence; playback
   stops after the last song.
7. **Browse** — search by title or artist; click a card to load the song.
8. **Share Config** (Library) copies the song's practice settings as JSON.

## Deployment Details

### AWS Amplify (frontend)

1. Amplify Console → **New app** → **Host web app** → GitHub → authorize →
   select `terryparks180-debug/MINS-Class`, branch `master`.
2. Build settings (auto-detected Vite is fine):
   - Build command: `npm run build` (or `npm ci && npm run build`)
   - Output directory: `dist`
3. After the first build, add environment variables in
   **App settings → Environment variables**:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
     `VITE_VALIDATE_API_URL` (after Lambda deploy) — then redeploy.
4. The app is publicly viewable; no login is required (authentication is
   unresolved — see below).

### Lambda API

```bash
cd serverless
npm install
npx serverless deploy        # requires AWS credentials configured locally
```

Copy the printed API Gateway base URL into `VITE_VALIDATE_API_URL` (no
`/validate-practice-settings` suffix) and redeploy the frontend.

## Manual Steps Required (INCOMPLETE ITEMS)

The following could not be completed in this environment because they
require Terry's Supabase/AWS accounts:

1. **Supabase project** — the project referenced in `api/.env`
   (`zhukupqwrhaciniwbdhd.supabase.co`) no longer resolves (deleted or
   paused). Create a new project at supabase.com, run the four SQL files
   above in the SQL Editor, and copy the project URL + anon key into
   `.env.local` (local) and Amplify environment variables (production).
2. **Amplify app** — connect the repo as described above.
3. **Lambda API** — `cd serverless && npm install && npx serverless deploy`
   with AWS credentials, then set `VITE_VALIDATE_API_URL`.
4. After deploy: verify the public URL loads without login and
   `POST /validate-practice-settings` returns JSON.

## Builder Implementation Decisions

These were **not** confirmed Client requirements; they are reasonable
choices made to produce a working Prototype 3:

- **Seeded demo user** (`10000000-…-00aa`) owns all rows because
  authentication/account behavior is unresolved.
- **Permissive RLS policies** (`USING (true)` for anon) are a temporary
  prototype limitation; must be tightened if auth is ever added.
- **Browse catalog = the imported Music Man library in Supabase.** No
  external streaming catalog was approved.
- **Slider steps:** loop points 0.1 s, playback speed 1%, metronome 1 BPM
  (Analyst-proposed defaults adopted by the Builder).
- **Spacebar = Play/Pause toggle** (same as the Play button). Pause vs Stop
  keyboard semantics remain unresolved; the visible Stop button still
  exists.
- **Supported time signatures:** 3/4, 4/4, 5/4, 7/8. Accent = first beat of
  each bar only; compound-meter accent rules were not confirmed.
- **Metronome BPM/meter are stored per song** in `PracticeSetting`
  (`metronome_bpm`, `beats_per_bar`, `beat_unit`) — separate from
  `playback_rate_percent`. Prototype 2's `tempo_bpm` column is left in
  place but unused.
- **Autoplay:** advances when a song ends naturally; an active loop takes
  precedence; playback stops after the last song; *Play Next Song* still
  works manually.
- **Audio files stay local** (data URL in memory/localStorage); the
  `Song.audio_file_path` column stores the file name. Supabase Storage was
  not wired up — documented limitation.
- **Validation API:** `POST /validate-practice-settings` runs before saving
  practice settings when `VITE_VALIDATE_API_URL` is set; unreachable API
  never blocks saving.
- **ShareRecord** exists in the schema; sharing UI remains the Prototype 2
  clipboard JSON export.

## Known Unresolved Requirements

- Authentication / account workflow, user roles (explicitly **not**
  implemented — no login was invented).
- Pause vs Stop semantics for keyboard control.
- Complete metronome meter range and compound-meter accent rules.
- Sharing permission model.
- Final external catalog decision.
- Edge cases of autoplay not confirmed by the Client.

## Known Issues / Limitations

- Seed songs have no playable audio (placeholder file names) — import your
  own audio to hear playback.
- Imported audio is stored in the browser (localStorage/memory), not
  Supabase Storage; very large files may not survive reload.
- The Prototype 2 Express API (`api/`) targets the old schema and is not
  used by the Prototype 3 frontend.
- React `act()` warnings appear in test output (non-fatal).

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`), Node 22.x:
checkout → setup Node → `npm ci` → `npm run lint` → `npm test -- --run` →
`npm run build` → upload `dist/` artifacts. No `continue-on-error`.

## Project Structure

```text
src/
  App.jsx                  # views, state, Supabase sync, autoplay
  lib/supabase.js          # Supabase client (anon key)
  utils/api.js             # data layer (songs, settings, setlists)
  components/              # AudioPlayer, Metronome, SongLibrary,
                           # SongBrowser, SetlistManager (+ CSS)
  test/                    # Vitest + Testing Library
db/
  01_schema.sql  02_seed.sql          # Prototype 2
  03_level3_schema.sql  04_level3_seed.sql  # Prototype 3
api/                       # Prototype 2 local Express API (reference)
serverless/                # Lambda + API Gateway validation API
tests/smoke.sh             # Prototype 2 API smoke tests
firstproj/                 # preserved earlier project content
docs/                      # PRD, task list, workspace rules
```
