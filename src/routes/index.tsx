import { createFileRoute } from '@tanstack/react-router'
import React, { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'

export const Route = createFileRoute('/')({
  component: Studio,
})

const STEPS = 16

interface AgentPattern {
  bpm: number
  description: string
  tracks: Record<string, boolean[]>
  rating?: number
  taughtAt?: string
}

function Studio() {
  const [prompt, setPrompt] = useState('Dark cyberpunk drum groove with pulsing synth bass, 128 BPM, energetic but tense')
  const [pattern, setPattern] = useState<AgentPattern>({
    bpm: 128,
    description: '',
    tracks: {
      kick: Array(STEPS).fill(false),
      snare: Array(STEPS).fill(false),
      hihat: Array(STEPS).fill(false),
      bass: Array(STEPS).fill(false),
    },
  })
  const [playing, setPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [audioReady, setAudioReady] = useState(false)
  const [rating, setRating] = useState(0)
  const [taught, setTaught] = useState<AgentPattern[]>([])

  const kick = useRef<Tone.MembraneSynth | null>(null)
  const snare = useRef<Tone.NoiseSynth | null>(null)
  const hat = useRef<Tone.MetalSynth | null>(null)
  const bass = useRef<Tone.MonoSynth | null>(null)
  const seq = useRef<Tone.Sequence | null>(null)

  useEffect(() => {
    kick.current = new Tone.MembraneSynth().toDestination()
    snare.current = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.18, sustain: 0 } }).toDestination()
    hat.current = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.08 }, resonance: 4000 }).toDestination()
    bass.current = new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.3 } }).toDestination()
    return () => {
      seq.current?.dispose()
      kick.current?.dispose()
      snare.current?.dispose()
      hat.current?.dispose()
      bass.current?.dispose()
    }
  }, [])

  const ensureAudio = async () => {
    if (!audioReady) {
      await Tone.start()
      setAudioReady(true)
    }
  }

  const applyAgentPattern = (p: AgentPattern) => {
    setPattern(p)
    Tone.getTransport().bpm.value = p.bpm
    setRating(0)
  }

  const generateFromPrompt = () => {
    const bpm = prompt.includes('fast') || prompt.includes('128') ? 128 : prompt.includes('slow') ? 90 : 110
    const kickP = Array(STEPS).fill(false).map((_, i) => i % 4 === 0 || (bpm > 120 && i % 8 === 4))
    const snareP = Array(STEPS).fill(false).map((_, i) => i % 8 === 4)
    const hihatP = Array(STEPS).fill(false).map((_, i) => i % 2 === 0)
    const bassP = Array(STEPS).fill(false).map((_, i) => i % 4 === 0 || i % 4 === 2)

    applyAgentPattern({
      bpm,
      description: prompt,
      tracks: { kick: kickP, snare: snareP, hihat: hihatP, bass: bassP },
    })
  }

  const togglePlay = async () => {
    await ensureAudio()
    if (playing) {
      Tone.getTransport().stop()
      seq.current?.stop()
      setPlaying(false)
    } else {
      seq.current?.dispose()
      seq.current = new Tone.Sequence((time, step) => {
        setCurrentStep(step)
        if (pattern.tracks.kick[step]) kick.current?.triggerAttackRelease('C1', '8n', time)
        if (pattern.tracks.snare[step]) snare.current?.triggerAttackRelease('8n', time)
        if (pattern.tracks.hihat[step]) hat.current?.triggerAttackRelease('16n', time)
        if (pattern.tracks.bass[step]) bass.current?.triggerAttackRelease('C2', '8n', time)
      }, [...Array(STEPS).keys()], '16n')

      seq.current.start(0)
      Tone.getTransport().start()
      setPlaying(true)
    }
  }

  const teachPattern = () => {
    if (rating === 0) return
    const taughtPattern: AgentPattern = {
      ...pattern,
      rating,
      taughtAt: new Date().toISOString(),
    }
    setTaught(prev => [...prev, taughtPattern])
    alert(`Taught! Rating ${rating}/5 saved. Export training data for neural engine / ANE.`) 
  }

  const exportTrainingData = () => {
    const data = {
      source: 'rhythmic-foundation-agent-studio',
      purpose: 'Teach neural engine and Apple Neural Engine (Core ML) music pattern generation',
      samples: taught,
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'neural-engine-training.json'
    a.click()
  }

  return (
    <div className="studio">
      <div className="card">
        <h2>Suno-style Prompt → Agent + Neural Pattern</h2>
        <textarea
          className="prompt-box"
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          placeholder="Describe the music you want…"
        />
        <div className="transport" style={{ marginTop: '0.75rem' }}>
          <button onClick={generateFromPrompt}>Generate Pattern</button>
          <button onClick={togglePlay}>{playing ? 'Stop' : 'Play'}</button>
          <span>BPM: {pattern.bpm}</span>
        </div>
      </div>

      {Object.entries(pattern.tracks).map(([name, steps]) => (
        <div key={name} className="card" style={{ display: 'grid', gridTemplateColumns: '80px 1fr', alignItems: 'center' }}>
          <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{name}</div>
          <div className="grid" style={{ gridTemplateColumns: `repeat(${STEPS}, 1fr)` }}>
            {steps.map((on, i) => (
              <button
                key={i}
                className={`step ${on ? 'on' : ''} ${currentStep === i && playing ? 'current' : ''}`}
                onClick={() => {
                  const next = [...steps]
                  next[i] = !next[i]
                  setPattern(p => ({ ...p, tracks: { ...p.tracks, [name]: next } }))
                }}
              />
            ))}
          </div>
        </div>
      ))}

      <div className="card">
        <h3>Teach the Neural Engine</h3>
        <p style={{ margin: '0.5rem 0 1rem', fontSize: '0.9rem' }}>Rate this pattern. High ratings teach the engine (and can train ANE/Core ML models) what good rhythmic foundations look like.</p>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
          {[1,2,3,4,5].map(n => (
            <button
              key={n}
              className={rating === n ? '' : 'secondary'}
              onClick={() => setRating(n)}
            >
              {n}
            </button>
          ))}
          <span>Rating: {rating || 'none'}</span>
        </div>
        <div className="transport">
          <button onClick={teachPattern} disabled={!rating}>Teach this Pattern</button>
          <button className="secondary" onClick={exportTrainingData} disabled={taught.length === 0}>
            Export Training Data ({taught.length})
          </button>
        </div>
        <p style={{ marginTop: '0.75rem', fontSize: '0.8rem', opacity: 0.7 }}>
          Training data can be used to fine-tune agents, or converted for Apple Neural Engine via Core ML / MLX.
        </p>
      </div>
    </div>
  )
}
