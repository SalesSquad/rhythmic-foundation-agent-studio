import {createFileRoute} from '@tanstack/react-router'
import {emptyPattern} from '../engine'
export const Route=createFileRoute('/agent')({component:()=>(
  <main className="studio"><section className="card">
  <h2>Agent interchange · v2</h2>
  <p>Generate, modify or exchange a versioned pattern through Studio → Agent interchange. Paste valid JSON to import, or export the current pattern and MIDI. This is a manual interchange boundary, not a network RPC.</p>
  <p>Tempo: integer 40–240 BPM. Length: 16 or 32 steps. Seed: unsigned 32-bit integer. Exactly four boolean tracks, each with the specified length. Legacy 16-step objects are accepted.</p>
  <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(emptyPattern(),null,2)}</pre>
  </section></main>
)})
