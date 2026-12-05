import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {generateSection,validateSong} from '../src/composition.ts'
import {defaultMix,renderProduction} from '../src/production.ts'
const path=process.argv[2];if(!path)throw Error('native WAV path required')
const binary=await readFile(new URL('../public/rhythmic_engine.wasm',import.meta.url))
const {instance}=await WebAssembly.instantiate(binary)
const h={version:1,title:'Benchmark fixture',root:0,minor:true,style:1,bpm:120,seed:42,revision:0}
const song=validateSong({...h,sections:[generateSection(instance.exports,h,'s1',2,2,42)]})
for(let i=0;i<3;i++)renderProduction(instance.exports,song,6,defaultMix())
const times=[];let result
for(let i=0;i<21;i++){const t=performance.now();result=renderProduction(instance.exports,song,6,defaultMix());times.push(performance.now()-t)}
times.sort((a,b)=>a-b)
const actual=Buffer.from(result.bytes),native=await readFile(path)
assert.equal(actual.length,native.length);assert.deepEqual(actual.subarray(0,44),native.subarray(0,44))
let maxError=0,squared=0,count=0
for(let i=44;i<actual.length;i+=3){const d=(actual.readIntLE(i,3)-native.readIntLE(i,3))/8388607;maxError=Math.max(maxError,Math.abs(d));squared+=d*d;count++}
assert.ok(maxError<0.0001,'Native/Wasm PCM parity gate failed')
console.log(JSON.stringify({kernel:'pcm48-v1',bucket:'2bars-120bpm-chorus-seed42',route:'wasm-cpu',source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),wasmSha256:createHash('sha256').update(binary).digest('hex'),calls:21,p95Ms:times[19],medianMs:times[10],maxError,rmsError:Math.sqrt(squared/count),frames:result.frames,clipped:result.clipped},null,2))
