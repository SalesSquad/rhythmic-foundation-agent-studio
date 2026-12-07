import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateProductionBuffer,validateProductionPcm,MAX_PRODUCTION_BYTES} from '../src/pcm-contract.ts'
function fixture(frames=2){
 const bytes=new Uint8Array(44+frames*6),v=new DataView(bytes.buffer)
 for(const [o,s] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<s.length;i++)bytes[o+i]=s.charCodeAt(i)
 for(const [o,n] of [[4,bytes.length-8],[16,16],[24,48000],[28,288000],[40,bytes.length-44]])v.setUint32(o,n,true)
 for(const [o,n] of [[20,1],[22,2],[32,6],[34,24]])v.setUint16(o,n,true)
 return bytes
}
const metrics=[2,0,0,0,1,0]
test('valid: silence and offset view',()=>{
 const b=fixture();assert.doesNotThrow(()=>validateProductionPcm(b,metrics));const storage=new Uint8Array(b.length+9);storage.set(b,5);assert.doesNotThrow(()=>validateProductionPcm(storage.subarray(5,5+b.length),metrics));assert.doesNotThrow(()=>validateProductionBuffer(0,MAX_PRODUCTION_BYTES,MAX_PRODUCTION_BYTES))
})
test('header: all canonical fields reject corruption',()=>{
 for(const o of [0,4,8,12,16,20,22,24,28,32,34,36,40]){const b=fixture();b[o]^=1;assert.throws(()=>validateProductionPcm(b,metrics),/WAV header/,String(o))}
})
test('bounds: reject malformed lengths and pointers',()=>{
 for(const [p,s,m] of [[-1,56,56],[1,56,56],[0,44,56],[0,55,56],[0,MAX_PRODUCTION_BYTES+6,MAX_PRODUCTION_BYTES+6],[NaN,56,56],[0,56,Infinity],[.5,56,100],[0,56.5,100]])assert.throws(()=>validateProductionBuffer(p,s,m),/buffer/)
 assert.throws(()=>validateProductionPcm(fixture().subarray(0,55),metrics),/buffer/)
})
test('metrics: reject invalid or inconsistent values',()=>{
 for(const m of [[1,0,0,0,1,0],[2.5,0,0,0,1,0],[2,NaN,0,0,1,0],[2,.9,0,0,1,0],[2,-.1,0,0,1,0],[2,.1,.2,0,1,0],[2,.2,-.1,0,1,0],[2,.2,.1,-.2,1,0],[2,.2,.1,0,0,0],[2,.2,.1,0,1.1,0],[2,.2,.1,0,1,1],[2,0,0,0,1],[2,0,0,0,1,0,0]])assert.throws(()=>validateProductionPcm(fixture(),m),/metrics/)
 assert.doesNotThrow(()=>validateProductionPcm(fixture(),[2,.89,.1,-.05,.5,0]))
})
