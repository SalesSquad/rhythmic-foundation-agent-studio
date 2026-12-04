import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {newSong} from '../src/composition.ts'
import {renderAudio} from '../src/audio.ts'
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/rhythmic_engine.wasm',import.meta.url)))
const e=instance.exports
test('actual Wasm PCM mix duration and independent WAV scan',()=>{
 const s=newSong(e,42,0,true,1,120),m=renderAudio(e,s),b=Buffer.from(m.bytes)
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(24),24000);assert.equal(b.readUInt16LE(34),16)
 assert.equal(m.frames,960000);assert.equal(b.readUInt32LE(40),m.frames*4)
 let peak=0,sum=0,sq=0,clipped=0
 for(let i=44;i<b.length;i+=2){const n=b.readInt16LE(i)/32767;peak=Math.max(peak,Math.abs(n));sum+=n;sq+=n*n;if(Math.abs(n)>=1)clipped++}
 assert.ok(Math.abs(peak-m.peak)<1e-6);assert.ok(Math.abs(Math.sqrt(sq/(m.frames*2))-m.rms)<1e-6);assert.ok(Math.abs(sum/(m.frames*2)-m.dc)<1e-6);assert.equal(clipped,m.clipped);assert.equal(clipped,0);assert.ok(m.rms>.01&&peak<.91)
 console.log(JSON.stringify({fixture:'20 bars 120 BPM',frames:m.frames,peak:m.peak,rms:m.rms,dc:m.dc,clipped:m.clipped}))
})
test('determinism and stem independence in real Wasm',()=>{
 const s=newSong(e,7,3,false,0,180);s.sections=s.sections.slice(0,1)
 const a=renderAudio(e,s,4),b=renderAudio(e,s,4);assert.deepEqual(a,b);assert.notDeepEqual(a.bytes,renderAudio(e,s,0).bytes)
 assert.throws(()=>renderAudio(e,s,7))
})
