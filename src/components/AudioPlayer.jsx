import { useState, useEffect, useRef, useCallback } from 'react'
import PropTypes from 'prop-types'
import './AudioPlayer.css'

function AudioPlayer({ song, onUpdateSong, onSongEnded }) {
  const audioContextRef = useRef(null)
  const audioBufferRef = useRef(null)
  const sourceNodeRef = useRef(null)
  const startTimeRef = useRef(0)
  const pauseTimeRef = useRef(0)
  const loopTimeoutRef = useRef(null)
  const countIntervalRef = useRef(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isCountingIn, setIsCountingIn] = useState(false)
  const [countDisplay, setCountDisplay] = useState('')

  const initAudioContext = useCallback(async () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume()
    }
  }, [])

  const loadAudio = useCallback(async () => {
    await initAudioContext()
    
    if (song.audioData && !audioBufferRef.current) {
      const response = await fetch(song.audioData)
      const arrayBuffer = await response.arrayBuffer()
      audioBufferRef.current = await audioContextRef.current.decodeAudioData(arrayBuffer)
      setDuration(audioBufferRef.current.duration)
    }
  }, [song.audioData, initAudioContext])

  const stopPlayback = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop()
      } catch {
        // Ignore if already stopped
      }
      sourceNodeRef.current = null
    }
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current)
      loopTimeoutRef.current = null
    }
    if (countIntervalRef.current) {
      clearInterval(countIntervalRef.current)
      countIntervalRef.current = null
    }
    setIsCountingIn(false)
    setCountDisplay('')
  }, [])

  // Reset decoded audio when the selected song changes.
  useEffect(() => {
    audioBufferRef.current = null
    pauseTimeRef.current = 0
    setCurrentTime(0)
    setIsPlaying(false)
  }, [song.id])

  useEffect(() => {
    loadAudio()
    return () => {
      stopPlayback()
    }
  }, [loadAudio, stopPlayback])

  const playAudio = useCallback((startTime = 0) => {
    if (!audioBufferRef.current || !audioContextRef.current) return

    stopPlayback()

    const source = audioContextRef.current.createBufferSource()
    source.buffer = audioBufferRef.current
    source.playbackRate.value = song.tempo
    sourceNodeRef.current = source

    source.connect(audioContextRef.current.destination)

    const actualStartTime = startTime || (pauseTimeRef.current || 0)
    const endTime = song.loopEnabled && song.loopEnd ? song.loopEnd : audioBufferRef.current.duration

    source.start(0, actualStartTime, endTime - actualStartTime)
    startTimeRef.current = audioContextRef.current.currentTime - actualStartTime / song.tempo
    pauseTimeRef.current = actualStartTime

    source.onended = () => {
      if (song.loopEnabled && song.loopStart !== null && song.loopEnd !== null) {
        // Looping takes precedence: onSongEnded is intentionally NOT called
        // while a loop is active.
        loopTimeoutRef.current = setTimeout(() => {
          playAudio(song.loopStart)
        }, 50)
      } else {
        setIsPlaying(false)
        pauseTimeRef.current = 0
        if (onSongEnded) onSongEnded()
      }
    }

    setIsPlaying(true)
  }, [song, stopPlayback, onSongEnded])

  const getCurrentTime = useCallback(() => {
    if (!audioContextRef.current || !startTimeRef.current) return 0
    return (audioContextRef.current.currentTime - startTimeRef.current) * song.tempo
  }, [song.tempo])

  const handlePlayPause = useCallback(async () => {
    if (isCountingIn) return
    await initAudioContext()
    await loadAudio()

    if (isPlaying) {
      stopPlayback()
      pauseTimeRef.current = getCurrentTime()
      setIsPlaying(false)
    } else {
      const countInBeats = song.countInBeats ?? 4
      if (countInBeats > 0 && pauseTimeRef.current === 0) {
        setIsCountingIn(true)
        let count = countInBeats
        setCountDisplay(count.toString())
        const beatMs = 60000 / (song.metronomeBpm || 120)

        countIntervalRef.current = setInterval(() => {
          count -= 1
          if (count > 0) {
            setCountDisplay(count.toString())
          } else {
            clearInterval(countIntervalRef.current)
            setIsCountingIn(false)
            setCountDisplay('')
            playAudio()
          }
        }, beatMs)
      } else {
        playAudio()
      }
    }
  }, [isPlaying, isCountingIn, initAudioContext, loadAudio, playAudio, stopPlayback, getCurrentTime, song.countInBeats, song.metronomeBpm])

  // Spacebar toggles the same Play/Pause action as the visible button.
  // Builder decision: Space = Play/Pause toggle (Pause vs Stop semantics were
  // not fully resolved in the Level 3 Specification). Ignored while typing in
  // text fields or when a button/control has focus, to avoid double activation.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return
      const target = e.target
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, button, [contenteditable="true"]')
      ) {
        return
      }
      e.preventDefault()
      handlePlayPause()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handlePlayPause])

  const handleStop = useCallback(() => {
    stopPlayback()
    pauseTimeRef.current = 0
    setIsPlaying(false)
    setCurrentTime(0)
  }, [stopPlayback])

  useEffect(() => {
    let animationFrame
    
    const updateTime = () => {
      if (isPlaying) {
        setCurrentTime(getCurrentTime())
        animationFrame = requestAnimationFrame(updateTime)
      }
    }

    if (isPlaying) {
      animationFrame = requestAnimationFrame(updateTime)
    }

    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame)
      }
    }
  }, [isPlaying, getCurrentTime])

  const handleTempoChange = (newTempo) => {
    onUpdateSong(song.id, { tempo: parseFloat(newTempo) })
    if (sourceNodeRef.current) {
      sourceNodeRef.current.playbackRate.value = parseFloat(newTempo)
    }
  }

  const handleLoopToggle = () => {
    const newLoopEnabled = !song.loopEnabled
    onUpdateSong(song.id, { loopEnabled: newLoopEnabled })
    if (!newLoopEnabled) {
      stopPlayback()
      playAudio(pauseTimeRef.current)
    }
  }

  const handleLoopStartChange = (time) => {
    onUpdateSong(song.id, { loopStart: parseFloat(time) })
  }

  const handleLoopEndChange = (time) => {
    onUpdateSong(song.id, { loopEnd: parseFloat(time) })
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleSeek = (e) => {
    const newTime = parseFloat(e.target.value)
    pauseTimeRef.current = newTime
    setCurrentTime(newTime)
    if (isPlaying) {
      playAudio(newTime)
    }
  }

  return (
    <div className="audio-player">
      <div className="player-header">
        <h2>{song.name}</h2>
        {isCountingIn && (
          <div className="count-in-display">{countDisplay}</div>
        )}
      </div>

      <div className="player-controls">
        <button onClick={handleStop} className="stop-button">Stop</button>
        <button onClick={handlePlayPause} className="play-button">
          {isPlaying ? 'Pause' : 'Play'}
        </button>
      </div>

      {!song.audioData && (
        <p className="no-audio-note">
          No playable audio for this song. Import an audio file in the Library to hear playback.
        </p>
      )}

      <div className="time-display">
        <span>{formatTime(currentTime)}</span>
        <input
          type="range"
          min="0"
          max={duration || 0}
          step="0.1"
          value={currentTime}
          onChange={handleSeek}
          className="seek-bar"
        />
        <span>{formatTime(duration)}</span>
      </div>

      <div className="tempo-control">
        <label>
          Tempo: {Math.round(song.tempo * 100)}%
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.01"
            value={song.tempo}
            onChange={(e) => handleTempoChange(e.target.value)}
            aria-label="Playback speed"
          />
        </label>
      </div>

      <div className="loop-control">
        <label>
          <input
            type="checkbox"
            checked={song.loopEnabled}
            onChange={handleLoopToggle}
          />
          Enable Loop
        </label>
        {song.loopEnabled && (
          <div className="loop-points">
            <div>
              <label>Start: {formatTime(song.loopStart || 0)}</label>
              <input
                type="range"
                min="0"
                max={duration || 0}
                step="0.1"
                value={song.loopStart || 0}
                onChange={(e) => handleLoopStartChange(e.target.value)}
                aria-label="Loop start"
              />
            </div>
            <div>
              <label>End: {formatTime(song.loopEnd || duration)}</label>
              <input
                type="range"
                min="0"
                max={duration || 0}
                step="0.1"
                value={song.loopEnd || duration}
                onChange={(e) => handleLoopEndChange(e.target.value)}
                aria-label="Loop end"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

AudioPlayer.propTypes = {
  song: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    audioData: PropTypes.string,
    tempo: PropTypes.number.isRequired,
    loopEnabled: PropTypes.bool.isRequired,
    loopStart: PropTypes.number,
    loopEnd: PropTypes.number,
    metronomeBpm: PropTypes.number,
    countInBeats: PropTypes.number,
  }).isRequired,
  onUpdateSong: PropTypes.func.isRequired,
  onSongEnded: PropTypes.func,
}

export default AudioPlayer
