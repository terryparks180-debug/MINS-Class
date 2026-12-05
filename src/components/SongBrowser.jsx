import { useState } from 'react'
import PropTypes from 'prop-types'
import './SongBrowser.css'

function SongBrowser({ songs, onSelectSong }) {
  const [searchQuery, setSearchQuery] = useState('')

  const query = searchQuery.toLowerCase()
  const filteredSongs = songs.filter(song =>
    song.name.toLowerCase().includes(query) ||
    (song.artist || '').toLowerCase().includes(query)
  )

  return (
    <div className="song-browser">
      <div className="browser-header">
        <h2>Browse Songs</h2>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search songs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="browser-content">
        <div className="info-message">
          <p>
            <strong>Note:</strong> Browse searches your imported Music Man library
            stored in Supabase. An external music catalog (Spotify, YouTube,
            Apple Music, etc.) has not been approved by the Client.
          </p>
        </div>

        {songs.length === 0 ? (
          <div className="empty-state">
            <p>No songs available. Import songs in the Library first.</p>
          </div>
        ) : (
          <div className="song-grid">
            {filteredSongs.map((song) => (
              <div
                key={song.id}
                className="song-card"
                onClick={() => onSelectSong(song)}
              >
                <div className="song-card-icon">🎵</div>
                <h3>{song.name}</h3>
                {song.artist && <p className="song-card-artist">{song.artist}</p>}
                <p className="song-card-meta">
                  Tempo: {Math.round(song.tempo * 100)}%
                </p>
              </div>
            ))}
          </div>
        )}

        {searchQuery && filteredSongs.length === 0 && (
          <div className="empty-state">
            <p>No songs match &quot;{searchQuery}&quot;</p>
          </div>
        )}
      </div>
    </div>
  )
}

SongBrowser.propTypes = {
  songs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      artist: PropTypes.string,
      tempo: PropTypes.number,
    })
  ).isRequired,
  onSelectSong: PropTypes.func.isRequired,
}

export default SongBrowser
