import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/agent')({
  component: () => (
    <div className="studio">
      <div className="card">
        <h2>Agent API</h2>
        <p>This studio is designed so Grok Bots (or any agent) can create music by producing structured patterns.</p>

        <h3 style={{ marginTop: '1.25rem' }}>Pattern JSON schema</h3>
        <pre style={{ background: '#0a0a12', padding: '1rem', borderRadius: 8, overflow: 'auto', fontSize: '0.8rem' }}>
{`{
  "bpm": 128,
  "description": "Dark cyberpunk groove",
  "tracks": {
    "kick": [true, false, false, false, ...],
    "snare": [...],
    "hihat": [...],
    "bass": [...]
  }
}`}
        </pre>

        <h3 style={{ marginTop: '1.25rem' }}>How agents create music</h3>
        <ol style={{ lineHeight: 1.7, marginLeft: '1.2rem' }}>
          <li>Read the user prompt or current pattern.</li>
          <li>Generate or mutate a 16-step boolean array per track.</li>
          <li>Write the JSON (or call a future endpoint).</li>
          <li>The studio loads it and plays it with Tone.js.</li>
        </ol>

        <h3 style={{ marginTop: '1.25rem' }}>Grok Bot example prompt</h3>
        <pre style={{ background: '#0a0a12', padding: '1rem', borderRadius: 8, fontSize: '0.8rem' }}>
{`Create a rhythmic-foundation pattern JSON:
- 128 BPM
- Kick on 1 and 3
- Snare on 2 and 4
- 16th-note hi-hats
- Pulsing bass
Return only valid JSON matching the schema.`}
        </pre>

        <p style={{ marginTop: '1rem' }}>
          Related repos: rhythmic-foundation, rhythmic-foundation-ui, rhythmic-foundation-studio
        </p>
      </div>
    </div>
  ),
})
