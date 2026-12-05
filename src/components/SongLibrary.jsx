import { useRef } from 'react'
import PropTypes from 'prop-types'
import './SongLibrary.css'

function SongLibrary({ songs, currentSong, onImportSong, onSelectSong, onDeleteSong }) {
  const fileInputRef = useRef(null)

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      onImportSong(file)
    }
    e.target.value = ''
  }

  const handleImportClick = () => {
    fileInputRef.current.click()
  }

  const handleShareSong = (song) => {
    const shareData = {
      name: song.name,
      artist: song.artist,
      tempo: song.tempo,
      metronomeBpm: song.metronomeBpm,
      beatsPerBar: song.beatsPerBar,
      beatUnit: song.beatUnit,
      loopStart: song.loopStart,
      loopEnd: song.loopEnd,
      loopEnabled: song.loopEnabled,
      countInBeats: song.countInBeats,
      metronomeEnabled: song.metronomeEnabled,
    }
    
    const shareString = JSON.stringify(shareData, null, 2)
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareString)
        .then(() => {
          alert('Song configuration copied to clipboard!')
        })
        .catch(() => {
          alert('Failed to copy to clipboard')
        })
    } else {
      alert('Clipboard not available in this browser')
    }
  }

  return (
    <div className="song-library">
      <div className="library-header">
        <h2>Song Library</h2>
        <button onClick={handleImportClick} className="import-button">
          Import Audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
      </div>

      {songs.length === 0 ? (
        <div className="empty-state">
          <p>No songs imported yet. Click &quot;Import Audio&quot; to add your first song.</p>
        </div>
      ) : (
        <div className="song-list">
          {songs.map((song) => (
            <div
              key={song.id}
              className={`song-item ${currentSong?.id === song.id ? 'active' : ''}`}
            >
              <div className="song-info">
                <h3>{song.name}</h3>
                {song.artist && <p className="song-artist">{song.artist}</p>}
                <p className="song-meta">
                  Tempo: {Math.round(song.tempo * 100)}%
                  {song.metronomeBpm && <span> | Metronome: {song.metronomeBpm} BPM</span>}
                  {song.beatsPerBar && <span> | {song.beatsPerBar}/{song.beatUnit}</span>}
                  {song.loopEnabled && (
                    <span> | Loop: {song.loopStart?.toFixed(1)}s - {song.loopEnd?.toFixed(1)}s</span>
                  )}
                </p>
              </div>
              <div className="song-actions">
                <button onClick={() => onSelectSong(song)}>
                  {currentSong?.id === song.id ? 'Playing' : 'Select'}
                </button>
                <button onClick={() => handleShareSong(song)} className="share-button">
                  Share Config
                </button>
                <button onClick={() => onDeleteSong(song.id)} className="delete-button">
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

SongLibrary.propTypes = {
  songs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      artist: PropTypes.string,
      tempo: PropTypes.number,
      loopEnabled: PropTypes.bool,
      loopStart: PropTypes.number,
      loopEnd: PropTypes.number,
    })
  ).isRequired,
  currentSong: PropTypes.shape({
    id: PropTypes.string,
  }),
  onImportSong: PropTypes.func.isRequired,
  onSelectSong: PropTypes.func.isRequired,
  onUpdateSong: PropTypes.func.isRequired,
  onDeleteSong: PropTypes.func.isRequired,
}

export default SongLibrary
