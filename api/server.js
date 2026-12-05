import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false
  },
  realtime: {
    ws: false // Disable WebSocket for Node.js 18 compatibility
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Music Man API is running' });
});

// GET /api/songs - Retrieve all songs
app.get('/api/songs', async (req, res) => {
  try {
    // Use the exact table name from schema: "Song" (capital S)
    const { data, error } = await supabase
      .from('Song')
      .select(`
        song_id,
        title,
        artist,
        audio_file_path,
        owner_user_id,
        User(display_name)
      `);

    if (error) {
      console.error('Supabase query failed:', error);
      return res.status(500).json({ error: 'Unable to retrieve songs', details: error.message });
    }

    res.json({ songs: data });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// GET /api/songs/:id - Retrieve a specific song
app.get('/api/songs/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from('Song')
      .select(`
        song_id,
        title,
        artist,
        audio_file_path,
        owner_user_id,
        User(display_name),
        PracticeSetting(
          setting_id,
          tempo_bpm,
          loop_start_seconds,
          loop_end_seconds,
          count_in_beats
        )
      `)
      .eq('song_id', id)
      .single();

    if (error) {
      console.error('Supabase query failed:', error);
      return res.status(404).json({ error: 'Song not found', details: error.message });
    }

    res.json({ song: data });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// GET /api/setlists - Retrieve all setlists
app.get('/api/setlists', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('Setlist')
      .select(`
        setlist_id,
        name,
        created_at,
        updated_at,
        owner_user_id,
        User(display_name),
        SetlistSong(
          setlist_song_id,
          position,
          transition_note,
          Song(
            song_id,
            title,
            artist
          )
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase query failed:', error);
      return res.status(500).json({ error: 'Unable to retrieve setlists', details: error.message });
    }

    res.json({ setlists: data });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// POST /api/setlists - Create a new setlist
app.post('/api/setlists', async (req, res) => {
  try {
    const { name, owner_user_id } = req.body;

    if (!name || !owner_user_id) {
      return res.status(400).json({ error: 'Missing required fields: name and owner_user_id' });
    }

    const { data, error } = await supabase
      .from('Setlist')
      .insert({
        name,
        owner_user_id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Supabase insert failed:', error);
      return res.status(500).json({ error: 'Unable to create setlist', details: error.message });
    }

    res.status(201).json({ setlist: data });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// GET /api/practice-settings/:songId - Retrieve practice settings for a song
app.get('/api/practice-settings/:songId', async (req, res) => {
  try {
    const { songId } = req.params;

    const { data, error } = await supabase
      .from('PracticeSetting')
      .select('*')
      .eq('song_id', songId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No practice settings found for this song
        return res.status(404).json({ error: 'Practice settings not found' });
      }
      console.error('Supabase query failed:', error);
      return res.status(500).json({ error: 'Unable to retrieve practice settings', details: error.message });
    }

    res.json({ practiceSetting: data });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// PUT /api/practice-settings/:songId - Update or create practice settings
app.put('/api/practice-settings/:songId', async (req, res) => {
  try {
    const { songId } = req.params;
    const { tempo_bpm, loop_start_seconds, loop_end_seconds, count_in_beats } = req.body;

    // Check if practice settings already exist
    const { data: existing } = await supabase
      .from('PracticeSetting')
      .select('setting_id')
      .eq('song_id', songId)
      .single();

    let result;

    if (existing) {
      // Update existing
      const { data, error } = await supabase
        .from('PracticeSetting')
        .update({
          tempo_bpm,
          loop_start_seconds,
          loop_end_seconds,
          count_in_beats
        })
        .eq('song_id', songId)
        .select()
        .single();

      if (error) {
        console.error('Supabase update failed:', error);
        return res.status(500).json({ error: 'Unable to update practice settings', details: error.message });
      }
      result = data;
    } else {
      // Create new
      const { data, error } = await supabase
        .from('PracticeSetting')
        .insert({
          song_id: songId,
          tempo_bpm,
          loop_start_seconds,
          loop_end_seconds,
          count_in_beats
        })
        .select()
        .single();

      if (error) {
        console.error('Supabase insert failed:', error);
        return res.status(500).json({ error: 'Unable to create practice settings', details: error.message });
      }
      result = data;
    }

    res.json({ practiceSetting: result });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', details: err.message });
});

// Start server
app.listen(PORT, () => {
  console.log(`Music Man API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});
