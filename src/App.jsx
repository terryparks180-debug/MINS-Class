import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'
import AudioPlayer from './components/AudioPlayer'
import SongLibrary from './components/SongLibrary'
import SetlistManager from './components/SetlistManager'
import SongBrowser from './components/SongBrowser'
import Metronome from './components/Metronome'
import {
  fetchSongs,
  fetchSetlists,
  createSong,
  updatePracticeSettings,
  deleteSong,
  createSetlist,
  updateSetlist,
  deleteSetlist,
  syncSetlistSongs,
  buildValidationPayload,
  isSupabaseConfigured,
} from './utils/api'

const VALIDATE_API_URL = import.meta.env.VITE_VALIDATE_API_URL

const DEFAULT_SONG_FIELDS = {
  tempo: 1.0,
  metronomeBpm: 120,
  beatsPerBar: 4,
  beatUnit: 4,
  loopStart: null,
  loopEnd: null,
  loopEnabled: false,
  countInBeats: 4,
  metronomeEnabled: false,
}

const METRONOME_STORAGE_KEY = 'musicman-metronome'

function loadMetronomePrefs() {
  try {
    const saved = localStorage.getItem(METRONOME_STORAGE_KEY)
    return saved ? JSON.parse(saved) : { bpm: 120, beatsPerBar: 4, beatUnit: 4 }
  } catch {
    return { bpm: 120, beatsPerBar: 4, beatUnit: 4 }
  }
}

function App() {
  const [currentView, setCurrentView] = useState('library')
  const [songs, setSongs] = useState([])
  const [currentSong, setCurrentSong] = useState(null)
  const [setlists, setSetlists] = useState([])
  const [activeSetlistId, setActiveSetlistId] = useState(null)
  const [metronome, setMetronome] = useState(loadMetronomePrefs)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [validationMessage, setValidationMessageState] = useState('')
  const audioStoreRef = useRef({}) // songId -> dataURL for locally imported audio

  // Calls the independent Lambda validation API when configured. Returns
  // true when settings are acceptable (or the API is unreachable - prototype
  // resilience), false when the API explicitly rejects them.
  const validatePracticeSettings = useCallback(async (song) => {
    if (!VALIDATE_API_URL) return true
    try {
      const res = await fetch(`${VALIDATE_API_URL}/validate-practice-settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildValidationPayload(song)),
      })
      if (!res.ok) return true // API error should not block local practice
      const data = await res.json()
      if (data.valid === false) {
        setValidationMessageState((data.errors || []).join(' '))
        return false
      }
      return true
    } catch {
      return true
    }
  }, [])

  const loadRemoteData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [songsData, setlistsData] = await Promise.all([
        fetchSongs(),
        fetchSetlists(),
      ])
      setSongs(songsData)
      setSetlists(setlistsData)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError('Could not reach the Supabase backend. Showing locally stored data.')
      restoreLocalData()
    } finally {
      setLoading(false)
    }
  }, [])

  const restoreLocalData = () => {
    const savedSongs = localStorage.getItem('musicman-songs')
    if (savedSongs) setSongs(JSON.parse(savedSongs))
    const savedSetlists = localStorage.getItem('musicman-setlists')
    if (savedSetlists) setSetlists(JSON.parse(savedSetlists))
  }

  useEffect(() => {
    loadRemoteData()
  }, [loadRemoteData])

  // Local fallbacks so the app still works without Supabase (e.g. tests).
  useEffect(() => {
    localStorage.setItem('musicman-songs', JSON.stringify(songs))
  }, [songs])

  useEffect(() => {
    localStorage.setItem('musicman-setlists', JSON.stringify(setlists))
  }, [setlists])

  useEffect(() => {
    localStorage.setItem(METRONOME_STORAGE_KEY, JSON.stringify(metronome))
  }, [metronome])

  // When the selected song changes, load its saved metronome settings into
  // the shared metronome panel (per-song PracticeSetting fields).
  useEffect(() => {
    if (currentSong) {
      setMetronome({
        bpm: currentSong.metronomeBpm ?? 120,
        beatsPerBar: currentSong.beatsPerBar ?? 4,
        beatUnit: currentSong.beatUnit ?? 4,
      })
    }
  }, [currentSong?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleImportSong = async (file) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      const audioData = e.target.result
      const title = file.name.replace(/\.[^/.]+$/, '')

      let songId = null
      if (isSupabaseConfigured) {
        try {
          songId = await createSong({ title, artist: '', audioFilePath: file.name })
        } catch (err) {
          console.error('Failed to create song in Supabase:', err)
          setError('Song metadata could not be saved to Supabase.')
        }
      }
      if (!songId) songId = `local-${Date.now()}`

      // Keep the audio locally; Supabase Storage integration is a documented
      // Prototype 3 limitation (see README).
      audioStoreRef.current[songId] = audioData
      try {
        localStorage.setItem(`musicman-audio-${songId}`, audioData)
      } catch {
        // Audio too large for localStorage - it will only play until reload.
      }

      const newSong = {
        id: songId,
        name: title,
        artist: '',
        audioFilePath: file.name,
        audioData,
        ...DEFAULT_SONG_FIELDS,
      }
      setSongs((prev) => [...prev, newSong])
      setCurrentSong(newSong)

      if (isSupabaseConfigured && !songId.startsWith('local-')) {
        try {
          await updatePracticeSettings(songId, newSong)
        } catch (err) {
          console.error('Failed to save initial practice settings:', err)
        }
      }
    }
    reader.readAsDataURL(file)
  }

  const persistSongSettings = useCallback(
    async (song) => {
      if (!isSupabaseConfigured || song.id.startsWith('local-')) return
      const valid = await validatePracticeSettings(song)
      if (!valid) {
        setValidationMessageState('Practice settings failed API validation and were not saved.')
        return
      }
      setValidationMessageState('')
      try {
        await updatePracticeSettings(song.id, song)
      } catch (err) {
        console.error('Failed to persist practice settings:', err)
        setError('Practice settings could not be saved to Supabase.')
      }
    },
    [validatePracticeSettings]
  )

  const handleUpdateSong = (songId, updates) => {
    setSongs((prev) =>
      prev.map((song) => (song.id === songId ? { ...song, ...updates } : song))
    )
    if (currentSong && currentSong.id === songId) {
      const merged = { ...currentSong, ...updates }
      setCurrentSong(merged)
      persistSongSettings(merged)
    }
  }

  const handleMetronomeChange = (patch) => {
    setMetronome((prev) => {
      const next = { ...prev, ...patch }
      if (currentSong) {
        handleUpdateSong(currentSong.id, {
          metronomeBpm: next.bpm,
          beatsPerBar: next.beatsPerBar,
          beatUnit: next.beatUnit,
        })
      }
      return next
    })
  }

  const handleDeleteSong = async (songId) => {
    setSongs((prev) => prev.filter((song) => song.id !== songId))
    if (currentSong && currentSong.id === songId) setCurrentSong(null)
    delete audioStoreRef.current[songId]
    localStorage.removeItem(`musicman-audio-${songId}`)
    if (isSupabaseConfigured && !songId.startsWith('local-')) {
      try {
        await deleteSong(songId)
      } catch (err) {
        console.error('Failed to delete song in Supabase:', err)
        setError('Song could not be fully deleted from Supabase.')
      }
    }
  }

  const refreshSetlists = async () => {
    if (!isSupabaseConfigured) return
    try {
      setSetlists(await fetchSetlists())
    } catch (err) {
      console.error('Failed to refresh setlists:', err)
    }
  }

  const handleCreateSetlist = async (name) => {
    if (isSupabaseConfigured) {
      try {
        await createSetlist(name)
        await refreshSetlists()
        return
      } catch (err) {
        console.error('Failed to create setlist:', err)
        setError('Setlist could not be created in Supabase.')
        return
      }
    }
    setSetlists((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, name, songs: [], autoplayEnabled: false, createdAt: new Date().toISOString() },
    ])
  }

  const handleUpdateSetlist = async (setlistId, updates) => {
    // Optimistic local update.
    setSetlists((prev) =>
      prev.map((s) => (s.id === setlistId ? { ...s, ...updates } : s))
    )
    if (!isSupabaseConfigured || setlistId.startsWith('local-')) return
    try {
      if (updates.songs) {
        await syncSetlistSongs(setlistId, updates.songs)
      }
      const meta = {}
      if (updates.name !== undefined) meta.name = updates.name
      if (updates.autoplayEnabled !== undefined) meta.autoplayEnabled = updates.autoplayEnabled
      if (Object.keys(meta).length) await updateSetlist(setlistId, meta)
      await refreshSetlists()
    } catch (err) {
      console.error('Failed to update setlist:', err)
      setError('Setlist change could not be saved to Supabase.')
      await refreshSetlists()
    }
  }

  const handleDeleteSetlist = async (setlistId) => {
    setSetlists((prev) => prev.filter((s) => s.id !== setlistId))
    if (activeSetlistId === setlistId) setActiveSetlistId(null)
    if (isSupabaseConfigured && !setlistId.startsWith('local-')) {
      try {
        await deleteSetlist(setlistId)
      } catch (err) {
        console.error('Failed to delete setlist:', err)
      }
    }
  }

  // Select a song for playback, restoring locally stored audio data when the
  // song came from Supabase (imported audio is not stored in the database).
  const selectSong = useCallback((song) => {
    if (!song.audioData) {
      const stored = audioStoreRef.current[song.id] || localStorage.getItem(`musicman-audio-${song.id}`)
      if (stored) {
        audioStoreRef.current[song.id] = stored
        song = { ...song, audioData: stored }
        setSongs((prev) => prev.map((s) => (s.id === song.id ? { ...s, audioData: stored } : s)))
      }
    }
    setCurrentSong(song)
  }, [])

  const playSongFromSetlist = useCallback((setlistId, song) => {
    setActiveSetlistId(setlistId)
    selectSong(song)
  }, [selectSong])

  // Autoplay: when the current song ends naturally (looping takes precedence
  // inside AudioPlayer, which does not fire onEnded while looping), advance
  // to the next song in the active setlist if autoplay is enabled. On the
  // last song, playback simply stops (Builder decision - last-song behavior
  // was not fully confirmed by the Client).
  const handleSongEnded = useCallback(() => {
    if (!activeSetlistId || !currentSong) return
    const setlist = setlists.find((s) => s.id === activeSetlistId)
    if (!setlist || !setlist.autoplayEnabled) return
    const idx = setlist.songs.indexOf(currentSong.id)
    if (idx === -1 || idx >= setlist.songs.length - 1) return
    const nextSong = songs.find((s) => s.id === setlist.songs[idx + 1])
    if (nextSong) playSongFromSetlist(setlist.id, nextSong)
  }, [activeSetlistId, currentSong, setlists, songs, playSongFromSetlist])

  return (
    <div className="app">
      <header className="app-header">
        <h1>Music Man</h1>
        <nav className="app-nav">
          <button
            className={currentView === 'library' ? 'active' : ''}
            onClick={() => setCurrentView('library')}
          >
            Library
          </button>
          <button
            className={currentView === 'browse' ? 'active' : ''}
            onClick={() => setCurrentView('browse')}
          >
            Browse
          </button>
          <button
            className={currentView === 'setlists' ? 'active' : ''}
            onClick={() => setCurrentView('setlists')}
          >
            Setlists
          </button>
        </nav>
      </header>

      <main className="app-main">
        {loading && <div className="loading">Loading...</div>}
        {error && <div className="error">{error}</div>}
        {validationMessage && <div className="error">{validationMessage}</div>}

        {!loading && currentView === 'library' && (
          <SongLibrary
            songs={songs}
            currentSong={currentSong}
            onImportSong={handleImportSong}
            onSelectSong={selectSong}
            onUpdateSong={handleUpdateSong}
            onDeleteSong={handleDeleteSong}
          />
        )}

        {!loading && currentView === 'browse' && (
          <SongBrowser
            songs={songs}
            onSelectSong={selectSong}
          />
        )}

        {!loading && currentView === 'setlists' && (
          <SetlistManager
            setlists={setlists}
            songs={songs}
            currentSongId={currentSong?.id || null}
            activeSetlistId={activeSetlistId}
            onCreateSetlist={handleCreateSetlist}
            onUpdateSetlist={handleUpdateSetlist}
            onDeleteSetlist={handleDeleteSetlist}
            onSelectSong={selectSong}
            onPlaySetlistSong={playSongFromSetlist}
          />
        )}
      </main>

      {currentSong && (
        <AudioPlayer
          song={currentSong}
          onUpdateSong={handleUpdateSong}
          onSongEnded={handleSongEnded}
        />
      )}

      <Metronome
        bpm={metronome.bpm}
        beatsPerBar={metronome.beatsPerBar}
        beatUnit={metronome.beatUnit}
        onChange={handleMetronomeChange}
      />
    </div>
  )
}

export default App
