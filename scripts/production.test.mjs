import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {newSong} from '../src/composition.ts'
import {renderProduction,defaultMix,validateMix} from '../src/production.ts'
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/rhythmic_engine.wasm',import.meta.url)))
const e=instance.exports
test('48 kHz 24-bit WAV exact duration and coherent stem sum',()=>{
 const s=newSong(e,42,0,true,1,120);s.sections=s.sections.slice(0,1)
 const settings=defaultMix();settings[0].gainDb=12;settings[3].ratio=3
 const m=renderProduction(e,s,6,settings),b=Buffer.from(m.bytes)
 assert.equal(b.readUInt32LE(24),48000);assert.equal(b.readUInt16LE(34),24);assert.equal(m.frames,192000);assert.equal(m.clipped,0)
 const stems=Array.from({length:6},(_,t)=>renderProduction(e,s,t,settings));assert.ok(stems.every(x=>x.gain===m.gain))
 const sb=stems.map(x=>Buffer.from(x.bytes));for(let i=44;i<b.length;i+=3){assert.ok(Math.abs(sb.reduce((v,s)=>v+s.readIntLE(i,3),0)-b.readIntLE(i,3))<=5)}
})
test('invalid mix, mute and render limit',()=>{
 const s=newSong(e,1,0,false,0,120);s.sections=s.sections.slice(0,1)
 const m=defaultMix();m[0].cutoff=NaN;assert.throws(()=>validateMix(m))
 const muted=defaultMix().map(x=>({...x,mute:true}));assert.equal(renderProduction(e,s,6,muted).rms,0)
 assert.throws(()=>renderProduction(e,{...newSong(e,1,0,false,0,40),sections:Array.from({length:6},(_,i)=>({...s.sections[0],id:'s'+(i+1),bars:8}))},6,defaultMix()))
})
