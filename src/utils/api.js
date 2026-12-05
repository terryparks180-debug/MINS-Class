import { supabase, isSupabaseConfigured } from '../lib/supabase'

// Prototype 3 uses a single seeded demo user because authentication
// requirements remain unresolved in the Level 3 Specification.
// Must match the user seeded in db/04_level3_seed.sql.
export const DEMO_USER_ID = '10000000-0000-4000-8000-0000000000aa'

const PRACTICE_FIELDS = [
  'playback_rate_percent',
  'metronome_bpm',
  'beats_per_bar',
  'beat_unit',
  'loop_start_seconds',
  'loop_end_seconds',
  'count_in_beats',
  'metronome_enabled',
  'loop_enabled',
]

function settingToSongFields(ps) {
  if (!ps) return {}
  return {
    tempo: ps.playback_rate_percent != null ? ps.playback_rate_percent / 100 : 1.0,
    metronomeBpm: ps.metronome_bpm ?? 120,
    beatsPerBar: ps.beats_per_bar ?? 4,
    beatUnit: ps.beat_unit ?? 4,
    loopStart: ps.loop_start_seconds ?? null,
    loopEnd: ps.loop_end_seconds ?? null,
    countInBeats: ps.count_in_beats ?? 4,
    metronomeEnabled: ps.metronome_enabled ?? false,
    loopEnabled: ps.loop_enabled ?? false,
  }
}

function songFieldsToSetting(songId, song) {
  return {
    song_id: songId,
    playback_rate_percent: (song.tempo ?? 1.0) * 100,
    metronome_bpm: song.metronomeBpm ?? 120,
    beats_per_bar: song.beatsPerBar ?? 4,
    beat_unit: song.beatUnit ?? 4,
    loop_start_seconds: song.loopStart ?? null,
    loop_end_seconds: song.loopEnd ?? null,
    count_in_beats: song.countInBeats ?? 4,
    metronome_enabled: song.metronomeEnabled ?? false,
    loop_enabled: song.loopEnabled ?? false,
  }
}

function rowToSong(row) {
  const ps = Array.isArray(row.PracticeSetting)
    ? row.PracticeSetting[0]
    : row.PracticeSetting
  return {
    id: row.song_id,
    name: row.title,
    artist: row.artist || '',
    audioFilePath: row.audio_file_path || null,
    ...settingToSongFields(ps),
  }
}

export async function fetchSongs() {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('Song')
    .select('song_id, title, artist, audio_file_path, PracticeSetting(*)')
    .order('title')
  if (error) throw error
  return (data || []).map(rowToSong)
}

export async function createSong({ title, artist = '', audioFilePath = null }) {
  if (!isSupabaseConfigured) return null
  const { data, error } = await supabase
    .from('Song')
    .insert({
      owner_user_id: DEMO_USER_ID,
      title,
      artist,
      audio_file_path: audioFilePath,
    })
    .select('song_id')
    .single()
  if (error) throw error
  return data.song_id
}

export async function updatePracticeSettings(songId, song) {
  if (!isSupabaseConfigured) return
  const row = songFieldsToSetting(songId, song)
  const { error } = await supabase
    .from('PracticeSetting')
    .upsert(row, { onConflict: 'song_id' })
  if (error) throw error
}

export async function deleteSong(songId) {
  if (!isSupabaseConfigured) return
  // Remove dependent rows first to satisfy foreign keys.
  await supabase.from('PracticeSetting').delete().eq('song_id', songId)
  await supabase.from('SetlistSong').delete().eq('song_id', songId)
  const { error } = await supabase.from('Song').delete().eq('song_id', songId)
  if (error) throw error
}

function rowToSetlist(row) {
  const entries = (row.SetlistSong || [])
    .slice()
    .sort((a, b) => a.position - b.position)
  return {
    id: row.setlist_id,
    name: row.name,
    songs: entries.map((e) => e.song_id),
    autoplayEnabled: row.autoplay_enabled ?? false,
    createdAt: row.created_at,
  }
}

export async function fetchSetlists() {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('Setlist')
    .select('setlist_id, name, autoplay_enabled, created_at, updated_at, SetlistSong(position, song_id)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map(rowToSetlist)
}

export async function createSetlist(name) {
  if (!isSupabaseConfigured) return null
  const { data, error } = await supabase
    .from('Setlist')
    .insert({
      owner_user_id: DEMO_USER_ID,
      name,
      autoplay_enabled: false,
    })
    .select('setlist_id')
    .single()
  if (error) throw error
  return data.setlist_id
}

export async function updateSetlist(setlistId, fields) {
  if (!isSupabaseConfigured) return
  const row = { updated_at: new Date().toISOString() }
  if (fields.name !== undefined) row.name = fields.name
  if (fields.autoplayEnabled !== undefined) row.autoplay_enabled = fields.autoplayEnabled
  const { error } = await supabase.from('Setlist').update(row).eq('setlist_id', setlistId)
  if (error) throw error
}

export async function deleteSetlist(setlistId) {
  if (!isSupabaseConfigured) return
  await supabase.from('SetlistSong').delete().eq('setlist_id', setlistId)
  const { error } = await supabase.from('Setlist').delete().eq('setlist_id', setlistId)
  if (error) throw error
}

// Reconcile a setlist's song membership and order with the desired ordered
// list of song ids. Keeps existing SetlistSong rows where possible.
export async function syncSetlistSongs(setlistId, orderedSongIds) {
  if (!isSupabaseConfigured) return
  const { data: existing, error: fetchError } = await supabase
    .from('SetlistSong')
    .select('setlist_song_id, song_id, position')
    .eq('setlist_id', setlistId)
  if (fetchError) throw fetchError

  const wanted = new Set(orderedSongIds)
  const rows = existing || []

  // Delete rows for songs no longer in the setlist.
  const toDelete = rows.filter((r) => !wanted.has(r.song_id)).map((r) => r.setlist_song_id)
  if (toDelete.length) {
    const { error } = await supabase.from('SetlistSong').delete().in('setlist_song_id', toDelete)
    if (error) throw error
  }

  const remaining = rows.filter((r) => wanted.has(r.song_id))
  const have = new Set(remaining.map((r) => r.song_id))

  // Insert songs that are new to the setlist.
  const toInsert = orderedSongIds.filter((id) => !have.has(id))
  if (toInsert.length) {
    const { error } = await supabase.from('SetlistSong').insert(
      toInsert.map((songId) => ({
        setlist_id: setlistId,
        song_id: songId,
        position: orderedSongIds.indexOf(songId) + 1,
      }))
    )
    if (error) throw error
  }

  // Rewrite positions to match the desired order for every member row.
  const { data: allRows, error: refetchError } = await supabase
    .from('SetlistSong')
    .select('setlist_song_id, song_id')
    .eq('setlist_id', setlistId)
  if (refetchError) throw refetchError

  for (const row of allRows || []) {
    const pos = orderedSongIds.indexOf(row.song_id) + 1
    if (pos > 0) {
      const { error } = await supabase
        .from('SetlistSong')
        .update({ position: pos })
        .eq('setlist_song_id', row.setlist_song_id)
      if (error) throw error
    }
  }
}

// Practice setting fields that can be validated by the Lambda API.
export function buildValidationPayload(song) {
  return {
    loopStart: song.loopStart ?? 0,
    loopEnd: song.loopEnd ?? null,
    audioDuration: song.duration ?? null,
    metronomeBpm: song.metronomeBpm ?? 120,
    beatsPerBar: song.beatsPerBar ?? 4,
    beatUnit: song.beatUnit ?? 4,
  }
}

export { PRACTICE_FIELDS, isSupabaseConfigured }
