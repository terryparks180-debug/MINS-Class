import { useState } from 'react'
import PropTypes from 'prop-types'
import './SetlistManager.css'

function SetlistManager({
  setlists,
  songs,
  currentSongId,
  activeSetlistId,
  onCreateSetlist,
  onUpdateSetlist,
  onDeleteSetlist,
  onSelectSong,
  onPlaySetlistSong,
}) {
  const [selectedSetlist, setSelectedSetlist] = useState(null)
  const [newSetlistName, setNewSetlistName] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  const handleCreateSetlist = (e) => {
    e.preventDefault()
    if (newSetlistName.trim()) {
      onCreateSetlist(newSetlistName.trim())
      setNewSetlistName('')
      setIsCreating(false)
    }
  }

  const handleAddSongToSetlist = (songId) => {
    if (!selectedSetlist) return

    const song = songs.find(s => s.id === songId)
    if (song && !selectedSetlist.songs.includes(songId)) {
      onUpdateSetlist(selectedSetlist.id, {
        songs: [...selectedSetlist.songs, songId]
      })
    }
  }

  const handleRemoveSongFromSetlist = (songId) => {
    if (!selectedSetlist) return

    onUpdateSetlist(selectedSetlist.id, {
      songs: selectedSetlist.songs.filter(id => id !== songId)
    })
  }

  const handleMoveSong = (fromIndex, toIndex) => {
    if (!selectedSetlist) return

    const newSongs = [...selectedSetlist.songs]
    const [movedSong] = newSongs.splice(fromIndex, 1)
    newSongs.splice(toIndex, 0, movedSong)

    onUpdateSetlist(selectedSetlist.id, { songs: newSongs })
  }

  const handlePlaySongInSetlist = (songId) => {
    const song = songs.find(s => s.id === songId)
    if (!song) return
    if (onPlaySetlistSong) {
      onPlaySetlistSong(selectedSetlist.id, song)
    } else {
      onSelectSong(song)
    }
  }

  const handlePlayNext = () => {
    if (!selectedSetlist || !selectedSetlist.songs.length) return

    // Play the song after the current one; if nothing from this setlist is
    // playing (or the current song is not in the setlist), start at the top.
    const currentIndex = selectedSetlist.songs.indexOf(currentSongId)
    const nextIndex = currentIndex === -1 ? 0 : currentIndex + 1
    if (nextIndex < selectedSetlist.songs.length) {
      handlePlaySongInSetlist(selectedSetlist.songs[nextIndex])
    }
  }

  const handleAutoplayToggle = () => {
    if (!selectedSetlist) return
    onUpdateSetlist(selectedSetlist.id, {
      autoplayEnabled: !selectedSetlist.autoplayEnabled
    })
  }

  return (
    <div className="setlist-manager">
      <div className="setlist-manager-header">
        <h2>Setlists</h2>
        {!isCreating ? (
          <button onClick={() => setIsCreating(true)} className="create-button">
            + New Setlist
          </button>
        ) : (
          <form onSubmit={handleCreateSetlist} className="create-form">
            <input
              type="text"
              value={newSetlistName}
              onChange={(e) => setNewSetlistName(e.target.value)}
              placeholder="Setlist name"
              autoFocus
            />
            <button type="submit">Create</button>
            <button type="button" onClick={() => setIsCreating(false)}>Cancel</button>
          </form>
        )}
      </div>

      <div className="setlist-manager-content">
        <div className="setlist-list">
          {setlists.length === 0 ? (
            <p className="empty-state">No setlists created yet.</p>
          ) : (
            setlists.map((setlist) => (
              <div
                key={setlist.id}
                className={`setlist-item ${selectedSetlist?.id === setlist.id ? 'active' : ''}`}
                onClick={() => setSelectedSetlist(setlist)}
              >
                <div className="setlist-info">
                  <h3>{setlist.name}</h3>
                  <p>
                    {setlist.songs.length} songs
                    {setlist.autoplayEnabled && <span className="autoplay-badge"> Autoplay</span>}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    if (confirm('Delete this setlist?')) {
                      onDeleteSetlist(setlist.id)
                      if (selectedSetlist?.id === setlist.id) {
                        setSelectedSetlist(null)
                      }
                    }
                  }}
                  className="delete-button"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>

        {selectedSetlist && (
          <div className="setlist-detail">
            <div className="setlist-detail-header">
              <h3>{selectedSetlist.name}</h3>
              <div className="setlist-playback-controls">
                <label className="autoplay-toggle">
                  <input
                    type="checkbox"
                    checked={selectedSetlist.autoplayEnabled || false}
                    onChange={handleAutoplayToggle}
                  />
                  Autoplay {selectedSetlist.autoplayEnabled ? 'ON' : 'OFF'}
                </label>
                <button onClick={handlePlayNext} className="next-button">
                  Play Next Song
                </button>
              </div>
            </div>

            <div className="setlist-songs">
              {selectedSetlist.songs.length === 0 ? (
                <p className="empty-state">No songs in this setlist.</p>
              ) : (
                selectedSetlist.songs.map((songId, index) => {
                  const song = songs.find(s => s.id === songId)
                  if (!song) return null

                  const isCurrent = songId === currentSongId && selectedSetlist.id === activeSetlistId

                  return (
                    <div
                      key={songId}
                      className={`setlist-song-item ${isCurrent ? 'now-playing' : ''}`}
                    >
                      <div className="song-order">
                        <span>{index + 1}</span>
                        {index > 0 && (
                          <button onClick={() => handleMoveSong(index, index - 1)} className="move-button">
                            ↑
                          </button>
                        )}
                        {index < selectedSetlist.songs.length - 1 && (
                          <button onClick={() => handleMoveSong(index, index + 1)} className="move-button">
                            ↓
                          </button>
                        )}
                      </div>
                      <div className="song-info">
                        <h4>
                          {song.name}
                          {isCurrent && <span className="now-playing-label"> (Now Playing)</span>}
                        </h4>
                      </div>
                      <div className="song-actions">
                        <button onClick={() => handlePlaySongInSetlist(songId)}>
                          Play
                        </button>
                        <button
                          onClick={() => handleRemoveSongFromSetlist(songId)}
                          className="remove-button"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <div className="add-songs-section">
              <h4>Add Songs</h4>
              {songs.length === 0 ? (
                <p className="empty-state">No songs available. Import songs in the Library first.</p>
              ) : (
                <div className="available-songs">
                  {songs
                    .filter(song => !selectedSetlist.songs.includes(song.id))
                    .map(song => (
                      <div key={song.id} className="available-song-item">
                        <span>{song.name}</span>
                        <button onClick={() => handleAddSongToSetlist(song.id)}>
                          Add
                        </button>
                      </div>
                    ))
                  }
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

SetlistManager.propTypes = {
  setlists: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      songs: PropTypes.arrayOf(PropTypes.string).isRequired,
      autoplayEnabled: PropTypes.bool,
      createdAt: PropTypes.string,
    })
  ).isRequired,
  songs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      tempo: PropTypes.number,
      loopEnabled: PropTypes.bool,
      loopStart: PropTypes.number,
      loopEnd: PropTypes.number,
    })
  ).isRequired,
  currentSongId: PropTypes.string,
  activeSetlistId: PropTypes.string,
  onCreateSetlist: PropTypes.func.isRequired,
  onUpdateSetlist: PropTypes.func.isRequired,
  onDeleteSetlist: PropTypes.func.isRequired,
  onSelectSong: PropTypes.func.isRequired,
  onPlaySetlistSong: PropTypes.func,
}

export default SetlistManager
