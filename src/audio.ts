import {flatten, type Song,loadComposition} from './composition.ts'
type Engine=Awaited<ReturnType<typeof loadComposition>>&{
 memory:WebAssembly.Memory
 audio_begin(bpm:number,steps:number,stem:number):number
 audio_add(step:number,duration:number,track:number,note:number,velocity:number):number
 audio_finish():number;audio_ptr():number;audio_metric(i:number):number
}
export type AudioResult={bytes:Uint8Array;frames:number;peak:number;rms:number;dc:number;gain:number;clipped:number}
export function renderAudio(engine:Awaited<ReturnType<typeof loadComposition>>,song:Song,stem=6):AudioResult{
 const e=engine as Engine,{steps,events}=flatten(song)
 if(e.audio_begin(song.bpm,steps,stem)!==1)throw Error('Audio request rejected')
 for(const n of events)if(e.audio_add(n.step,n.duration,n.track,n.note,n.velocity)!==1)throw Error('Audio event rejected')
 const size=e.audio_finish();if(size<44||size>30000000)throw Error('Audio render failed')
 const ptr=e.audio_ptr();if(ptr<0||ptr+size>e.memory.buffer.byteLength)throw Error('Invalid audio buffer')
 const bytes=new Uint8Array(new Uint8Array(e.memory.buffer,ptr,size))
 const [frames,peak,rms,dc,gain,clipped]=Array.from({length:6},(_,i)=>e.audio_metric(i))
 if(![frames,peak,rms,dc,gain,clipped].every(Number.isFinite)||size!==44+frames*4)throw Error('Invalid audio metrics')
 return {bytes,frames,peak,rms,dc,gain,clipped}
}
