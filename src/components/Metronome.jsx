import { useState, useEffect, useRef, useCallback } from 'react'
import PropTypes from 'prop-types'
import './Metronome.css'

// Builder implementation decision: the Prototype 3 supported meter list is
// 3/4, 4/4, 5/4 and 7/8 (the Analyst's proposed examples). The exact final
// range and compound-meter accent rules were not fully confirmed by the
// Client. Accent behavior: the first beat of every bar is accented
// (higher-pitched click); all other beats use the normal click.
const TIME_SIGNATURES = [
  { label: '3/4', beatsPerBar: 3, beatUnit: 4 },
  { label: '4/4', beatsPerBar: 4, beatUnit: 4 },
  { label: '5/4', beatsPerBar: 5, beatUnit: 4 },
  { label: '7/8', beatsPerBar: 7, beatUnit: 8 },
]

function Metronome({ bpm, beatsPerBar, beatUnit, onChange }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(0)

  const audioContextRef = useRef(null)
  const nextNoteTimeRef = useRef(0)
  const beatNumberRef = useRef(0)

  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume()
    }
  }, [])

  const playClick = useCallback(() => {
    if (!audioContextRef.current) return

    const osc = audioContextRef.current.createOscillator()
    const gainNode = audioContextRef.current.createGain()

    osc.connect(gainNode)
    gainNode.connect(audioContextRef.current.destination)

    // Accent the first beat of each bar
    if (beatNumberRef.current % beatsPerBar === 0) {
      osc.frequency.value = 1000
    } else {
      osc.frequency.value = 800
    }

    gainNode.gain.value = 0.5
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContextRef.current.currentTime + 0.1)

    osc.start(audioContextRef.current.currentTime)
    osc.stop(audioContextRef.current.currentTime + 0.1)

    beatNumberRef.current++
    setCurrentBeat(beatNumberRef.current % beatsPerBar)
  }, [beatsPerBar])

  const scheduler = useCallback(() => {
    if (!audioContextRef.current) return

    while (nextNoteTimeRef.current < audioContextRef.current.currentTime + 0.1) {
      playClick()
      const secondsPerBeat = 60.0 / bpm
      nextNoteTimeRef.current += secondsPerBeat
    }
  }, [bpm, playClick])

  useEffect(() => {
    let animationFrame

    if (isPlaying) {
      const schedule = () => {
        scheduler()
        animationFrame = requestAnimationFrame(schedule)
      }
      animationFrame = requestAnimationFrame(schedule)
    }

    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame)
      }
    }
  }, [isPlaying, scheduler])

  const handleToggle = () => {
    initAudioContext()

    if (isPlaying) {
      setIsPlaying(false)
      beatNumberRef.current = 0
      setCurrentBeat(0)
    } else {
      setIsPlaying(true)
      nextNoteTimeRef.current = audioContextRef.current ? audioContextRef.current.currentTime : 0
      beatNumberRef.current = 0
    }
  }

  const handleBpmChange = (newBpm) => {
    onChange({ bpm: parseInt(newBpm, 10) })
  }

  const handleTimeSignatureChange = (label) => {
    const sig = TIME_SIGNATURES.find((s) => s.label === label)
    if (sig) {
      onChange({ beatsPerBar: sig.beatsPerBar, beatUnit: sig.beatUnit })
      beatNumberRef.current = 0
      setCurrentBeat(0)
    }
  }

  const currentSignature = TIME_SIGNATURES.find(
    (s) => s.beatsPerBar === beatsPerBar && s.beatUnit === beatUnit
  )

  return (
    <div className="metronome">
      <div className="metronome-display">
        <div className="bpm-display">{bpm} BPM</div>
        <div className="beat-indicator">
          {Array.from({ length: beatsPerBar }, (_, beat) => (
            <div
              key={beat}
              className={`beat-dot ${currentBeat === beat ? 'active' : ''}`}
            />
          ))}
        </div>
        <div className="time-signature-display">
          {beatsPerBar}/{beatUnit}
        </div>
      </div>
      <div className="metronome-controls">
        <button onClick={handleToggle} className={isPlaying ? 'active' : ''}>
          {isPlaying ? 'Stop' : 'Start'}
        </button>
        <div className="bpm-control">
          <label>
            BPM:
            <input
              type="range"
              min="40"
              max="240"
              step="1"
              value={bpm}
              onChange={(e) => handleBpmChange(e.target.value)}
              aria-label="Metronome tempo"
            />
          </label>
          <input
            type="number"
            min="40"
            max="240"
            step="1"
            value={bpm}
            onChange={(e) => handleBpmChange(e.target.value)}
            className="bpm-input"
            aria-label="Metronome BPM"
          />
        </div>
        <div className="time-signature-control">
          <label htmlFor="time-signature">Time:</label>
          <select
            id="time-signature"
            value={currentSignature ? currentSignature.label : `${beatsPerBar}/${beatUnit}`}
            onChange={(e) => handleTimeSignatureChange(e.target.value)}
          >
            {TIME_SIGNATURES.map((sig) => (
              <option key={sig.label} value={sig.label}>
                {sig.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}

Metronome.propTypes = {
  bpm: PropTypes.number.isRequired,
  beatsPerBar: PropTypes.number.isRequired,
  beatUnit: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
}

export default Metronome
