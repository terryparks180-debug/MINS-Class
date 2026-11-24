# Music Man API

Local Express API for Music Man prototype, connecting to Supabase database.

## Requirements

- Node.js 22.x

## Installation

```bash
cd api
npm install
```

## Environment Variables

Create a `.env` file in the `api/` directory based on `.env.example`:

```bash
cp .env.example .env
```

Required variables:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Your Supabase service role key (server-side only)
- `SUPABASE_ANON_KEY` - Your Supabase anon key
- `PORT` - Server port (default: 3000)

**Important:** Never commit `.env` files. The service role key must remain server-side.

## Starting the Server

```bash
npm start
```

Or for development with auto-reload:

```bash
npm run dev
```

The server will start on `http://localhost:3000`.

## Endpoints

### GET /api/health
Health check endpoint.

### GET /api/songs
Retrieve all songs with owner information.

### GET /api/songs/:id
Retrieve a specific song with practice settings.

### GET /api/setlists
Retrieve all setlists with their songs.

### POST /api/setlists
Create a new setlist.

**Request body:**
```json
{
  "name": "My Setlist",
  "owner_user_id": "uuid"
}
```

### GET /api/practice-settings/:songId
Retrieve practice settings for a song.

### PUT /api/practice-settings/:songId
Update or create practice settings for a song.

**Request body:**
```json
{
  "tempo_bpm": 120,
  "loop_start_seconds": 10,
  "loop_end_seconds": 30,
  "count_in_beats": 4
}
```

## Running Smoke Tests

```bash
cd ..
chmod +x tests/smoke.sh
BASE_URL=http://localhost:3000 ./tests/smoke.sh
```

## Known Limitations

- No user authentication system
- Owner identification for test operations uses hardcoded user IDs from seed data
- Audio file paths are placeholders, not actual playable audio files
- RLS policies are not disabled; tests use service role key for full access

## Database Schema

The API uses the following Supabase tables:
- `User` - User accounts
- `Song` - Songs with metadata
- `PracticeSetting` - Practice settings per song
- `Setlist` - Setlists
- `SetlistSong` - Songs in setlists
- `ShareRecord` - Sharing records

See `db/01_schema.sql` for the complete schema.

## Owner Identification for Testing

For prototype testing, the API uses the user IDs from the seed data:
- Alex Rivera: `10000000-0000-4000-8000-000000000001`
- Jordan Lee: `10000000-0000-4000-8000-000000000002`
- Casey Morgan: `10000000-0000-4000-8000-000000000003`

This is for prototype testing only and does not represent production authorization.
