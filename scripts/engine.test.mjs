import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validatePattern,emptyPattern,generate,midiBytes,readSamples} from '../src/engine.ts'
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/rhythmic_engine.wasm',import.meta.url)))
const e=instance.exports
test('actual Wasm ABI and deterministic 32-step generation',()=>{
  assert.equal(e.engine_version(),2)
  const p=generate(e,'techno 128 BPM',42,32,[],false)
  assert.equal(p.bpm,128);assert.equal(p.steps,32)
  assert.deepEqual(p,generate(e,'techno 128 BPM',42,32,[],false))
  assert.ok(p.tracks.kick[28])
  assert.notDeepEqual(p,generate(e,'techno 128 BPM',43,32,[],false))
})
test('legacy import and adversarial rejection',()=>{
  const {version,seed,steps,...legacy}=emptyPattern()
  assert.equal(validatePattern(legacy).steps,16)
  for(const p of [{...legacy,bpm:0},{...legacy,bpm:NaN},{...legacy,version:99},{...legacy,steps:32},{...legacy,tracks:{...legacy.tracks,kick:Array(16).fill(1)}},{...legacy,tracks:{...legacy.tracks,extra:[]}}])assert.throws(()=>validatePattern(p))
})
test('rated preference actually influences generation',()=>{
  const p=generate(e,'house',4,32,[],false)
  const all={...p,tracks:Object.fromEntries(Object.keys(p.tracks).map(t=>[t,Array(32).fill(false)]))}
  assert.notDeepEqual(generate(e,'house',4,32,[{pattern:all,rating:5,taughtAt:'2026-12-04T00:00:00Z'}],true),p)
  assert.deepEqual(generate(e,'house',4,32,[{pattern:all,rating:1,taughtAt:'2026-12-04T00:00:00Z'}],true),p)
})
test('MIDI bytes parse and final step survives unsigned mask',()=>{
  const p=generate(e,'house',7,32,[],false)
  p.tracks.kick=Array(32).fill(false);p.tracks.kick[31]=true
  p.tracks.snare.fill(false);p.tracks.hihat.fill(false);p.tracks.bass.fill(false)
  const b=Buffer.from(midiBytes(e,p))
  assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt32BE(18),b.length-22)
  let i=22,tick=0;const notes=[]
  while(i<b.length){let d=0,x;do{x=b[i++];d=(d<<7)|(x&127)}while(x&128);tick+=d;const status=b[i++];if(status===255){const meta=b[i++],len=b[i++];i+=len;if(meta===47)break}else if((status&240)===192)i++;else {const note=b[i++],vel=b[i++];if((status&240)===144&&vel)notes.push([tick,status,note])}}
  assert.deepEqual(notes,[[31*120,0x99,36]]);assert.equal(tick,3840)
})
test('persistent sample admission filters malformed records',()=>{
  const p=emptyPattern();globalThis.localStorage={getItem:()=>JSON.stringify([{pattern:p,rating:5,taughtAt:'2026-12-04T00:00:00Z'},{pattern:p,rating:9,taughtAt:'invalid'},null])}
  assert.equal(readSamples().length,1)
  globalThis.localStorage={getItem:()=>'{broken'};assert.deepEqual(readSamples(),[])
})
