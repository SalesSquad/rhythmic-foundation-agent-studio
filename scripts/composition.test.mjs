import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {newSong,replaceSection,validateSong,flatten,exportSong,editSong} from '../src/composition.ts'
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/rhythmic_engine.wasm',import.meta.url)))
const e=instance.exports
test('real Wasm composition generates complete deterministic arrangement',()=>{
 const s=newSong(e,42,9,true,3,128)
 assert.equal(e.composition_version(),1)
 assert.equal(s.sections.length,6);assert.equal(flatten(s).steps,320)
 assert.deepEqual(s,newSong(e,42,9,true,3,128))
 const pcs=[0,2,3,5,7,8,10]
 for(const n of flatten(s).events.filter(n=>n.track>=3))assert.ok(pcs.includes((n.note+12-s.root)%12))
 assert.notDeepEqual(s,newSong(e,43,9,true,3,128))
})
test('section regeneration is isolated and stale edits rejected',()=>{
 const s=newSong(e,42,0,false,1,120),next=replaceSection(e,s,'s3',0,17,2,8)
 assert.equal(next.revision,1);assert.equal(next.sections[2].revision,1)
 assert.deepEqual(next.sections.filter(p=>p.id!=='s3'),s.sections.filter(p=>p.id!=='s3'))
 assert.equal(flatten(next).steps,384);assert.throws(()=>replaceSection(e,next,'s3',0,1,2,4))
})
test('agent edits are revision guarded and preserve untouched sections',()=>{
 const s=newSong(e,42,0,false,0,120),next=editSong(s,0,{type:'muteTrack',id:'s2',track:2})
 assert.ok(next.sections[1].events.every(n=>n.track!==2))
 assert.deepEqual(next.sections[0],s.sections[0]);assert.deepEqual(next.sections.slice(2),s.sections.slice(2))
 const moved=editSong(next,1,{type:'moveSection',id:'s2',to:0})
 assert.deepEqual(moved.sections[0],next.sections[1])
 assert.throws(()=>editSong(moved,0,{type:'muteTrack',id:'s1',track:0}))
})
test('rejects duplicate sections, invalid notes, overlap, wrong drum pitch',()=>{
 const s=newSong(e,1,0,false,0,120)
 assert.throws(()=>validateSong({...s,sections:[s.sections[0],s.sections[0]]}))
 const mutate=fn=>{const c=structuredClone(s);fn(c.sections[0]);return c}
 for(const fn of [p=>p.events.push({...p.events[0]}),p=>p.events[0].velocity=0,p=>p.events[0].step=999,p=>p.events.find(n=>n.track===0).note=38])assert.throws(()=>validateSong(mutate(fn)))
 assert.throws(()=>validateSong({...s,bpm:241}))
})
test('SMF format 1 exact note identity, velocity, timing and duration for six tracks',()=>{
 const s=newSong(e,22,6,true,2,105),{steps,events}=flatten(s),b=Buffer.from(exportSong(e,s))
 assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt16BE(8),1);assert.equal(b.readUInt16BE(10),7);assert.equal(b.readUInt16BE(12),480)
 let pos=14,notes=[]
 for(let track=-1;track<6;track++){
  assert.equal(b.toString('ascii',pos,pos+4),'MTrk');const end=pos+8+b.readUInt32BE(pos+4);pos+=8
  let tick=0;const active=new Map()
  function vlq(){let n=0,x;do{x=b[pos++];n=(n<<7)|(x&127)}while(x&128);return n}
  while(pos<end){
   tick+=vlq();const status=b[pos++]
   if(status===255){const meta=b[pos++],len=vlq();pos+=len;if(meta===47){assert.equal(tick,steps*120);assert.equal(pos,end)}}
   else if((status&240)===192)pos++
   else {const note=b[pos++],velocity=b[pos++],channel=status&15;assert.equal(channel,track<3?9:track-3);if((status&240)===144){assert.ok(!active.has(note));active.set(note,{step:tick/120,velocity})}else{const n=active.get(note);assert.ok(n);notes.push({...n,note,track,duration:tick/120-n.step});active.delete(note)}}
  }
  assert.equal(active.size,0)
 }
 assert.equal(pos,b.length)
 const sort=a=>a.sort((x,y)=>x.step-y.step||x.track-y.track||x.note-y.note)
 assert.deepEqual(sort(notes),sort(events))
})
