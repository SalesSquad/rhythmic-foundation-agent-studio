import {loadEngine} from './engine.ts'
export const kinds=['Intro','Verse','Chorus','Bridge','Outro'] as const
export const trackNames=['Kick','Snare','Hi-hat','Bass','Harmony','Melody'] as const
export type Note={step:number;duration:number;track:number;note:number;velocity:number}
export type Section={id:string;kind:number;bars:2|4|8;seed:number;revision:number;events:Note[]}
export type Song={version:1;title:string;bpm:number;root:number;minor:boolean;style:number;seed:number;revision:number;sections:Section[]}
type CompositionEngine=Awaited<ReturnType<typeof loadEngine>>&{
 composition_version():number;section_generate(seed:number,root:number,minor:number,kind:number,bars:number,style:number):number;section_event(index:number):number;
 arrangement_begin(bpm:number,steps:number):number;arrangement_add(step:number,duration:number,track:number,note:number,velocity:number):number;arrangement_finish():number;
}
export async function loadComposition():Promise<CompositionEngine>{
 const e=await loadEngine() as CompositionEngine
 if(e.composition_version()!==1)throw Error('Unsupported Music IR engine')
 return e
}
function int(x:unknown,min:number,max:number):x is number{return typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max}
function obj(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Expected object');return x as Record<string,unknown>}
export function validateSong(value:unknown):Song{
 const s=obj(value)
 if(s.version!==1||typeof s.title!=='string'||s.title.length>200||!int(s.bpm,40,240)||!int(s.root,0,11)||typeof s.minor!=='boolean'||!int(s.style,0,3)||!int(s.seed,0,0xffffffff)||!int(s.revision,0,0xffffffff)||!Array.isArray(s.sections)||s.sections.length<1||s.sections.length>6)throw Error('Invalid song header')
 const ids=new Set<string>();let total=0
 const sections:Section[]=s.sections.map(v=>{
  const p=obj(v)
  if(typeof p.id!=='string'||!/^s[0-9]{1,6}$/.test(p.id)||ids.has(p.id)||!int(p.kind,0,4)||(p.bars!==2&&p.bars!==4&&p.bars!==8)||!int(p.seed,0,0xffffffff)||!int(p.revision,0,0xffffffff)||!Array.isArray(p.events)||p.events.length>8192)throw Error('Invalid or duplicate section')
  ids.add(p.id);const length=p.bars*16;total+=p.events.length;if(total>8192)throw Error('Event budget exceeded')
  const events:Note[]=p.events.map(v=>{const e=obj(v);if(!int(e.step,0,length-1)||!int(e.duration,1,16)||e.step+e.duration>length||!int(e.track,0,5)||!int(e.note,0,127)||!int(e.velocity,1,127)||(e.track<3&&e.note!==[36,38,42][e.track]))throw Error('Invalid note');return {step:e.step,duration:e.duration,track:e.track,note:e.note,velocity:e.velocity}})
  const last=new Map<number,number>()
  for(const e of [...events].sort((a,b)=>a.track-b.track||a.note-b.note||a.step-b.step)){
   const key=e.track*128+e.note;if(e.step<(last.get(key)??0))throw Error('Overlapping identical notes');last.set(key,e.step+e.duration)
  }
  events.sort((a,b)=>a.step-b.step||a.track-b.track||a.note-b.note)
  return {id:p.id,kind:p.kind,bars:p.bars,seed:p.seed,revision:p.revision,events}
 })
 return {version:1,title:s.title,bpm:s.bpm,root:s.root,minor:s.minor,style:s.style,seed:s.seed,revision:s.revision,sections}
}
export function generateSection(e:CompositionEngine,header:Pick<Song,'root'|'minor'|'style'>,id:string,kind:number,bars:2|4|8,seed:number,revision=0):Section{
 const n=e.section_generate(seed,header.root,Number(header.minor),kind,bars,header.style)
 if(!n||n>8192)throw Error('Section generation failed')
 const events=Array.from({length:n},(_,i)=>{const x=e.section_event(i)>>>0;if(x===0xffffffff)throw Error('Invalid event index');return {step:x&127,duration:(x>>>7)&31,track:(x>>>12)&7,note:(x>>>15)&127,velocity:(x>>>22)&127}})
 return {id,kind,bars,seed,revision,events}
}
export function newSong(e:CompositionEngine,seed:number,root:number,minor:boolean,style:number,bpm:number):Song{
 const h={version:1 as const,title:'New composition',bpm,root,minor,style,seed,revision:0}
 const specs:[number,2|4|8][]=[[0,2],[1,4],[2,4],[1,4],[3,4],[4,2]]
 return validateSong({...h,sections:specs.map(([kind,bars],i)=>generateSection(e,h,'s'+(i+1),kind,bars,seed))})
}
export function replaceSection(e:CompositionEngine,song:Song,id:string,expectedRevision:number,seed:number,kind:number,bars:2|4|8):Song{
 const s=validateSong(song),old=s.sections.find(p=>p.id===id)
 if(!old||s.revision!==expectedRevision||s.revision===0xffffffff||old.revision===0xffffffff)throw Error('Stale or unknown section revision')
 return validateSong({...s,revision:s.revision+1,sections:s.sections.map(p=>p.id===id?generateSection(e,s,id,kind,bars,seed,p.revision+1):p)})
}
export function flatten(song:Song):{steps:number;events:Note[]}{
 const s=validateSong(song);let offset=0;const events:Note[]=[]
 for(const section of s.sections){events.push(...section.events.map(e=>({...e,step:e.step+offset})));offset+=section.bars*16}
 return {steps:offset,events}
}
export function exportSong(e:CompositionEngine,song:Song):Uint8Array{
 const s=validateSong(song),{steps,events}=flatten(s)
 if(e.arrangement_begin(s.bpm,steps)!==1)throw Error('Export rejected')
 for(const n of events)if(e.arrangement_add(n.step,n.duration,n.track,n.note,n.velocity)!==1)throw Error('Event rejected')
 const size=e.arrangement_finish();if(size<22||size>200000)throw Error('Arrangement MIDI failed')
 return Uint8Array.from({length:size},(_,i)=>e.midi_byte(i))
}
export function readSong():Song|undefined{try{return validateSong(JSON.parse(localStorage.getItem('rhythmic-song-v1')??'null'))}catch{return undefined}}

export type Edit={type:'muteTrack';id:string;track:number}|{type:'moveSection';id:string;to:number}|{type:'replaceNote';id:string;index:number;note:Note}
export function editSong(song:Song,expectedRevision:number,edit:Edit):Song{
 const s=validateSong(song),i=s.sections.findIndex(p=>p.id===edit.id)
 if(i<0||s.revision!==expectedRevision||s.revision===0xffffffff)throw Error('Stale or unknown section revision')
 const sections=[...s.sections],p=sections[i]
 if(edit.type==='moveSection'){
  if(!int(edit.to,0,sections.length-1))throw Error('Invalid section position')
  sections.splice(i,1);sections.splice(edit.to,0,p)
 }else{
  if(p.revision===0xffffffff)throw Error('Section revision exhausted')
  let events=[...p.events]
  if(edit.type==='muteTrack'){if(!int(edit.track,0,5))throw Error('Invalid track');events=events.filter(n=>n.track!==edit.track)}
  else if(edit.type==='replaceNote'){if(!int(edit.index,0,events.length-1))throw Error('Unknown note');events[edit.index]=edit.note}
  else throw Error('Unsupported edit')
  sections[i]={...p,revision:p.revision+1,events}
 }
 return validateSong({...s,revision:s.revision+1,sections})
}
