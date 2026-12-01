# Agent-Native Music Studio

Suno-inspired browser music studio where **humans and agents** (Grok Bots) can create music.

## Concept
- Text prompt → structured musical pattern (like Suno, but agent-controllable)
- 16-step multi-track sequencer (kick, snare, hi-hat, bass)
- Tone.js playback
- Export / import JSON that agents can read and write

## Agent-native design
Agents create music by producing this JSON:

```json
{
  "bpm": 128,
  "description": "Dark cyberpunk drum groove with pulsing synth bass",
  "tracks": {
    "kick": [true, false, false, false, true, false, false, false, ...],
    "snare": [...],
    "hihat": [...],
    "bass": [...]
  }
}
```

Grok Bots can be prompted to output this format, then the studio loads and plays it.

## Run
```bash
npm install
npm run dev
```

## Pages
- `/` — Prompt + sequencer + play
- `/agent` — Schema and bot instructions

## Next steps for full agent creation
- Real AI generation endpoint (or Grok Bot routine that writes patterns)
- More tracks / instruments
- Piano roll + MIDI export
- Sample packs
- Collaborative agent sessions
- Full song structure (intro/verse/drop)

Baseline inspired by Suno’s prompt-to-music workflow, rebuilt so agents are first-class creators.
