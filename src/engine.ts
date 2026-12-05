export const tracks = ['kick','snare','hihat','bass'] as const
export type Track = typeof tracks[number]
export type Pattern = { version: 2; bpm: number; steps: 16|32; seed: number; description: string; tracks: Record<Track, boolean[]> }
export type Sample = { pattern: Pattern; rating: number; taughtAt: string }
type Engine = {engine_version(): number; pattern_mask(seed:number,style:number,track:number,steps:number):number; event_note(track:number,step:number,seed:number):number; event_velocity(track:number,step:number,seed:number):number; midi_prepare(bpm:number,steps:number,seed:number,k:number,s:number,h:number,b:number):number; midi_byte(i:number):number}
export async function loadEngine(): Promise<Engine> {
  const response = await fetch(import.meta.env.BASE_URL+'rhythmic_engine.wasm')
  if (!response.ok) throw Error('Rust engine unavailable')
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer())
  const engine = instance.exports as unknown as Engine
  if (engine.engine_version() !== 2) throw Error('Unsupported engine version')
  return engine
}
export function emptyPattern(): Pattern {
  return {version:2,bpm:120,steps:16,seed:1,description:'',tracks:{kick:Array(16).fill(false),snare:Array(16).fill(false),hihat:Array(16).fill(false),bass:Array(16).fill(false)}}
}
export function validatePattern(value: unknown): Pattern {
  if (!value || typeof value !== 'object') throw Error('Expected pattern object')
  const p = value as Record<string,unknown>
  if (p.version !== 2 && p.version !== undefined) throw Error('Unsupported pattern version')
  const steps = p.steps ?? 16, seed = p.seed ?? 1
  if ((steps !== 16 && steps !== 32) || typeof p.bpm !== 'number' || !Number.isInteger(p.bpm) || p.bpm<40 || p.bpm>240 || typeof seed!=='number' || !Number.isInteger(seed) || seed<0 || seed>0xffffffff || typeof p.description!=='string' || p.description.length>2000 || !p.tracks || typeof p.tracks!=='object') throw Error('Invalid tempo, length, seed, description or tracks')
  const raw = p.tracks as Record<string,unknown>
  if (Object.keys(raw).length !== 4) throw Error('Exactly four supported tracks required')
  const entries = tracks.map(name => {
    const a=raw[name]
    if (!Array.isArray(a) || a.length!==steps || a.some(x=>typeof x!=='boolean')) throw Error('Invalid '+name+' track')
    return [name,[...a]]
  })
  return {version:2,bpm:p.bpm,steps,seed,description:p.description,tracks:Object.fromEntries(entries) as Pattern['tracks']}
}
export function generate(engine:Engine,prompt:string,seed:number,steps:16|32,samples:Sample[],learn:boolean): Pattern {
  const text=prompt.toLowerCase(), explicit=text.match(/\b(\d{2,3})\s*bpm\b/)
  const bpm=explicit ? Math.min(240,Math.max(40,Number(explicit[1]))) : /slow|hidas|half.time/.test(text)?90:/fast|nopea|dance|techno/.test(text)?128:110
  const style=/half.time|trap|slow|hidas/.test(text)?2:/dance|techno|house/.test(text)?1:/syncopat|funk|cyberpunk/.test(text)?3:0
  const best=learn ? [...samples].filter(s=>s.rating>=4 && s.pattern.steps===steps).sort((a,b)=>b.rating-a.rating || b.taughtAt.localeCompare(a.taughtAt))[0] : undefined
  const result=Object.fromEntries(tracks.map((name,t)=>{
    const mask=engine.pattern_mask(seed,style,t,steps)>>>0
    return [name,Array.from({length:steps},(_,i)=>best && ((seed+i*17+t*31)>>>0)%4===0 ? best.pattern.tracks[name][i] : Boolean((mask>>>i)&1))]
  })) as Pattern['tracks']
  return validatePattern({version:2,bpm,steps,seed,description:prompt,tracks:result})
}
export function midiBytes(engine:Engine,p:Pattern):Uint8Array {
  const valid=validatePattern(p)
  const masks=tracks.map(t=>valid.tracks[t].reduce((m,on,i)=>on?(m|(1<<i))>>>0:m,0))
  const n=engine.midi_prepare(valid.bpm,valid.steps,valid.seed,masks[0],masks[1],masks[2],masks[3])
  if(n<22||n>10000) throw Error('MIDI export failed')
  return Uint8Array.from({length:n},(_,i)=>engine.midi_byte(i))
}
export function readSamples(): Sample[] {
  try {
    const raw=JSON.parse(localStorage.getItem('rhythmic-samples-v2')??'[]')
    if(!Array.isArray(raw)) return []
    return raw.slice(-200).flatMap(s=>{try{if(!Number.isInteger(s.rating)||s.rating<1||s.rating>5||typeof s.taughtAt!=='string'||!Number.isFinite(Date.parse(s.taughtAt)))return [];return [{pattern:validatePattern(s.pattern),rating:s.rating,taughtAt:s.taughtAt}]}catch{return []}})
  } catch {return []}
}
