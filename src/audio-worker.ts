import {loadComposition,type Song} from './composition'
import {renderAudio} from './audio'
self.onmessage=async(e:MessageEvent<{song:Song;stem:number}>)=>{
 try{
  const result=renderAudio(await loadComposition(),e.data.song,e.data.stem)
  self.postMessage({ok:true,result}, {transfer:[result.bytes.buffer as ArrayBuffer]})
 }catch(err){self.postMessage({ok:false,error:String(err)})}
}
