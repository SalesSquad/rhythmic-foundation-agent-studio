import {flatten, type Song,loadComposition} from './composition.ts'
export type TrackMix={gainDb:number;pan:number;cutoff:number;ratio:number;mute:boolean}
export const defaultMix=():TrackMix[]=>Array.from({length:6},()=>({gainDb:0,pan:0,cutoff:22000,ratio:1,mute:false}))
type Engine=Awaited<ReturnType<typeof loadComposition>>&{
 memory:WebAssembly.Memory
 production_begin(bpm:number,steps:number,stem:number):number
 production_track(track:number,gainDb:number,pan:number,cutoff:number,ratio:number,mute:number):number
 production_add(step:number,duration:number,track:number,note:number,velocity:number):number
 production_finish():number;production_ptr():number;production_metric(i:number):number
}
export function validateMix(x:unknown):TrackMix[]{
 if(!Array.isArray(x)||x.length!==6)throw Error('Six mixer tracks required')
 const inRange=(v:unknown,l:number,h:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=l&&v<=h
 return x.map(m=>{if(!m||typeof m!=='object'||!inRange(m.gainDb,-60,12)||!inRange(m.pan,-1,1)||!inRange(m.cutoff,100,22000)||!inRange(m.ratio,1,8)||typeof m.mute!=='boolean')throw Error('Invalid mixer parameter');return {gainDb:m.gainDb,pan:m.pan,cutoff:m.cutoff,ratio:m.ratio,mute:m.mute}})
}
export function renderProduction(engine:Awaited<ReturnType<typeof loadComposition>>,song:Song,stem:number,mix:TrackMix[]){
 const e=engine as Engine,{steps,events}=flatten(song),settings=validateMix(mix)
 if(!Number.isInteger(stem)||stem<0||stem>6||e.production_begin(song.bpm,steps,stem)!==1)throw Error('Production request rejected (maximum 120 seconds)')
 settings.forEach((s,t)=>{if(e.production_track(t,s.gainDb,s.pan,s.cutoff,s.ratio,Number(s.mute))!==1)throw Error('Mixer rejected')})
 for(const n of events)if(e.production_add(n.step,n.duration,n.track,n.note,n.velocity)!==1)throw Error('Production event rejected')
 const size=e.production_finish(),ptr=e.production_ptr()
 if(size<44||size>34560044||ptr<0||ptr+size>e.memory.buffer.byteLength)throw Error('Production render failed')
 const bytes=new Uint8Array(new Uint8Array(e.memory.buffer,ptr,size))
 const [frames,peak,rms,dc,gain,clipped]=Array.from({length:6},(_,i)=>e.production_metric(i))
 if(![frames,peak,rms,dc,gain,clipped].every(Number.isFinite)||size!==44+frames*6)throw Error('Invalid production metrics')
 return {bytes,frames,peak,rms,dc,gain,clipped,sampleRate:48000,bits:24}
}

export function readMix():TrackMix[]{try{return validateMix(JSON.parse(localStorage.getItem('rhythmic-mix-v1')??'null'))}catch{return defaultMix()}}
