import {loadComposition,type Song} from './composition'
import {renderAudio} from './audio'
import {renderProduction,type TrackMix,type PcmRange} from './production'
import {selectRoute} from './routing'
self.onmessage=async(e:MessageEvent<{song:Song;stem:number;mix?:TrackMix[];range?:PcmRange;quality?:'production'|'preview'}>)=>{
 try{
  const start=performance.now(),engine=await loadComposition()
  const route=selectRoute({kernel:e.data.quality==='production'?'pcm48-v1':'pcm24-v1',build:'studio-production-v1',bucket:'offline-audio',now:Date.now(),errorLimit:0.000001},['wasm-cpu'],[])
  if(e.data.quality==='production'&&!e.data.mix)throw Error('Production mixer settings required')
  if(e.data.range!==undefined&&e.data.quality!=='production')throw Error('Range export requires production quality')
  const pcm=e.data.quality==='production'?renderProduction(engine,e.data.song,e.data.stem,e.data.mix!,e.data.range):{...renderAudio(engine,e.data.song,e.data.stem),sampleRate:24000,bits:16}
  const result={...pcm,route:route.route,routeReason:route.reason,elapsedMs:performance.now()-start}
  self.postMessage({ok:true,result}, {transfer:[result.bytes.buffer as ArrayBuffer]})
 }catch(err){self.postMessage({ok:false,error:String(err)})}
}
