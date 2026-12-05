import {readModel,rankCandidates,songFeatures} from '../preferences'
import type {AudioResult} from '../audio'
import {readMix,validateMix,sectionRange,type TrackMix} from '../production'
type RenderResult=AudioResult&{sampleRate:number;bits:number;route:string;routeReason:string;elapsedMs:number}
import {createFileRoute} from '@tanstack/react-router'
import {useEffect,useRef,useState} from 'react'
import {loadComposition,newSong,replaceSection,validateSong,flatten,exportSong,readSong,editSong,kinds,trackNames,type Song} from '../composition'
export const Route=createFileRoute('/arrangement')({component:Arrangement})
const keys=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
function download(name:string,data:Blob){const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function Arrangement(){
 const [model]=useState(readModel),[usePreference,setUsePreference]=useState(false)
 const [engine,setEngine]=useState<Awaited<ReturnType<typeof loadComposition>>>()
 const [song,setSong]=useState<Song|undefined>(readSong),[seed,setSeed]=useState(42),[root,setRoot]=useState(0),[minor,setMinor]=useState(true),[style,setStyle]=useState(0),[bpm,setBpm]=useState(120)
 const [status,setStatus]=useState('Loading composition engine…'),[json,setJson]=useState(''),[selected,setSelected]=useState('s1'),[playing,setPlaying]=useState(false),[muteTrack,setMuteTrack]=useState(2)
 const [rendering,setRendering]=useState(false),[stem,setStem]=useState(6),[metrics,setMetrics]=useState<Omit<RenderResult,'bytes'>>()
 const [mix,setMix]=useState<TrackMix[]>(readMix),[quality,setQuality]=useState<'production'|'preview'>('production'),[renderUrl,setRenderUrl]=useState(''),[rankReport,setRankReport]=useState('')
 const currentUrl=useRef('')
 function clearRender(){if(currentUrl.current)URL.revokeObjectURL(currentUrl.current);currentUrl.current='';setRenderUrl('');setMetrics(undefined)}
 const worker=useRef<Worker>()
 const audio=useRef<AudioContext>(),timer=useRef<ReturnType<typeof setTimeout>>(),generation=useRef(0)
 function stop(){generation.current++;if(timer.current)clearTimeout(timer.current);const a=audio.current;audio.current=undefined;if(a)void a.close().catch(()=>{});setPlaying(false)}
 useEffect(()=>{let mounted=true;loadComposition().then(e=>{if(mounted){setEngine(e);setStatus('Composition engine ready')}}).catch(e=>{if(mounted)setStatus(String(e))});return()=>{mounted=false;worker.current?.terminate();if(currentUrl.current)URL.revokeObjectURL(currentUrl.current);generation.current++;if(timer.current)clearTimeout(timer.current);if(audio.current)void audio.current.close().catch(()=>{})}},[])
 useEffect(()=>{if(song)try{localStorage.setItem('rhythmic-song-v1',JSON.stringify(song))}catch{setStatus('Song persistence unavailable')}},[song])
 useEffect(()=>{try{localStorage.setItem('rhythmic-mix-v1',JSON.stringify(mix))}catch{setStatus('Mixer persistence unavailable')}},[mix])
 function apply(s:Song){stop();worker.current?.terminate();worker.current=undefined;setRendering(false);clearRender();setRankReport('');setSong(s);if(!s.sections.some(p=>p.id===selected))setSelected(s.sections[0].id)}
 function action(fn:()=>void){try{fn()}catch(e){setStatus(String(e))}}
 async function preview(){
  if(!song)return;if(playing){stop();return}
  stop();const token=generation.current
  try{
   const a=new AudioContext();audio.current=a;await a.resume();if(token!==generation.current)return
   const {steps,events}=flatten(song),unit=60/song.bpm/4,start=a.currentTime+.08
   const master=a.createGain();master.gain.value=.12;const compressor=a.createDynamicsCompressor();master.connect(compressor).connect(a.destination)
   // Bounded preview synthesis; same pitched events and durations as MIDI, not a mastered render.
   for(const e of events){const t=start+e.step*unit,d=e.duration*unit,osc=a.createOscillator(),gain=a.createGain();osc.type=e.track===3?'triangle':e.track===4?'sine':e.track===5?'triangle':'sine';osc.frequency.value=e.track<3?[55,170,700][e.track]:440*Math.pow(2,(e.note-69)/12);const duration=e.track<3?Math.min(d,.09):d;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(e.velocity/127*(e.track===4?.12:.25),t+Math.min(.008,duration/3));gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain).connect(master);osc.start(t);osc.stop(t+duration+.01)}
   setPlaying(true);setStatus('Preview scheduled');timer.current=setTimeout(()=>{if(token===generation.current)stop()},(steps*unit+.15)*1000)
  }catch(e){stop();setStatus(String(e))}
 }
 function renderWav(selectedOnly=false){
  if(!song||rendering)return
  if(selectedOnly&&quality!=='production')throw Error('Range export requires production quality')
  const range=selectedOnly?sectionRange(song,selected):undefined
  clearRender();const w=new Worker(new URL('../audio-worker.ts',import.meta.url),{type:'module'});worker.current=w;setRendering(true);setStatus('Rendering PCM…')
  const done=()=>{w.terminate();if(worker.current===w){worker.current=undefined;setRendering(false)}}
  w.onerror=()=>{if(worker.current===w)setStatus('Audio worker failed');done()}
  w.onmessage=(ev:MessageEvent<{ok:boolean;result?:RenderResult;error?:string}>)=>{
   if(worker.current!==w)return
   if(ev.data.ok&&ev.data.result){const {bytes,...m}=ev.data.result;setMetrics(m);const blob=new Blob([Uint8Array.from(bytes).buffer],{type:'audio/wav'});currentUrl.current=URL.createObjectURL(blob);setRenderUrl(currentUrl.current);download((stem===6?'mix':trackNames[stem])+(selectedOnly?'-'+selected:'')+'.wav',blob);setStatus('WAV rendered')}
   else setStatus(ev.data.error??'Audio render failed')
   done()
  }
  w.postMessage({song,stem,quality,mix:validateMix(mix),range})
 }
 const section=song?.sections.find(s=>s.id===selected)
 return <main className="studio"><section className="card"><h2>Composition & Arrangement</h2><p role="status">{status}</p><p>Deterministic tonal composition, editable sections and six-track Music IR.</p><div className="transport">
 <label>Seed <input type="number" value={seed} min={0} max={4294967295} onChange={e=>setSeed(Number(e.target.value)>>>0)}/></label>
 <label>Key <select value={root} onChange={e=>setRoot(Number(e.target.value))}>{keys.map((k,i)=><option value={i} key={k}>{k}</option>)}</select></label>
 <label>Mode <select value={minor?'minor':'major'} onChange={e=>setMinor(e.target.value==='minor')}><option>minor</option><option>major</option></select></label>
 <label>Style <select value={style} onChange={e=>setStyle(Number(e.target.value))}>{['Balanced','Dance','Half-time','Syncopated'].map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
 <label>BPM <input type="number" min={40} max={240} value={bpm} onChange={e=>setBpm(Number(e.target.value))}/></label>
 <label><input type="checkbox" disabled={!model} checked={usePreference} onChange={e=>setUsePreference(e.target.checked)}/> Rank by imported preference model</label><button disabled={!engine} onClick={()=>action(()=>{if(engine){const candidates=Array.from({length:model&&usePreference?8:1},(_,i)=>newSong(engine,(seed+i)>>>0,root,minor,style,bpm));const rank=model&&usePreference?rankCandidates(model,candidates,songFeatures):undefined;apply(rank?.selected??candidates[0]);if(rank)setRankReport('Selected seed '+rank.selected.seed+' · predicted preference '+rank.score.toFixed(3)+' vs '+rank.baselineScore.toFixed(3)+' baseline (8 candidates)');setStatus('Arrangement generated')}})}>Compose song</button>
 </div>{rankReport&&<p>{rankReport}</p>}</section>
 {song&&<><section className="card"><h3>{song.title} · {keys[song.root]} {song.minor?'minor':'major'} · {song.bpm} BPM</h3><p>{song.sections.reduce((n,s)=>n+s.bars,0)} bars · revision {song.revision} · {song.sections.reduce((n,s)=>n+s.events.length,0)} notes</p>
 <div className="transport">{song.sections.map(s=><button key={s.id} aria-pressed={s.id===selected} className={s.id===selected?'':'secondary'} onClick={()=>setSelected(s.id)}>{kinds[s.kind]} · {s.bars} bars</button>)}</div>
 <div className="transport" style={{marginTop:12}}><button onClick={preview}>{playing?'Stop sketch':'Preview sketch'}</button><button disabled={!engine} onClick={()=>action(()=>{if(engine)download('arrangement.mid',new Blob([Uint8Array.from(exportSong(engine,song)).buffer],{type:'audio/midi'}))})}>Export multitrack MIDI</button><button onClick={()=>download('music-ir.json',new Blob([JSON.stringify(song,null,2)],{type:'application/json'}))}>Export Music IR</button></div>
 <div className="transport" style={{marginTop:12}}><label>Quality <select value={quality} disabled={rendering} onChange={e=>{clearRender();setQuality(e.target.value as 'production'|'preview')}}><option value="production">48 kHz / 24-bit</option><option value="preview">24 kHz / 16-bit preview</option></select></label><label>Render <select value={stem} disabled={rendering} onChange={e=>{clearRender();setStem(Number(e.target.value))}}><option value={6}>Stereo mix</option>{trackNames.map((n,i)=><option key={n} value={i}>{n} stem</option>)}</select></label><button disabled={rendering} onClick={()=>action(()=>renderWav())}>{rendering?'Rendering…':'Export WAV'}</button>{quality==='production'&&<button disabled={rendering||!section} onClick={()=>action(()=>renderWav(true))}>Export selected section WAV</button>}{rendering&&<button onClick={()=>{worker.current?.terminate();worker.current=undefined;setRendering(false);setStatus('Render cancelled')}}>Cancel render</button>}</div>
 {quality==='production'&&<section aria-label="Production mixer"><h3>Production mixer</h3>{mix.map((m,i)=><div className="transport" key={i}><strong>{trackNames[i]}</strong>{(['gainDb','pan','cutoff','ratio'] as const).map((field,j)=><label key={field}>{field} <input aria-label={trackNames[i]+' '+field} type="number" disabled={rendering} min={[-60,-1,100,1][j]} max={[12,1,22000,8][j]} step={[1,0.1,100,0.5][j]} value={m[field]} onChange={e=>action(()=>{const n=Number(e.target.value);const next=validateMix(mix.map((v,k)=>k===i?{...v,[field]:n}:v));clearRender();setMix(next)})}/></label>)}<label><input type="checkbox" disabled={rendering} checked={m.mute} onChange={e=>{clearRender();setMix(mix.map((v,k)=>k===i?{...v,mute:e.target.checked}:v))}}/> Mute</label></div>)}</section>}{metrics&&<p>PCM: {(metrics.frames/metrics.sampleRate).toFixed(2)} s · {metrics.sampleRate} Hz / {metrics.bits} bit · peak {metrics.peak.toFixed(3)} · RMS {metrics.rms.toFixed(3)} · clipped {metrics.clipped} · {metrics.route} · {(metrics.elapsedMs/1000).toFixed(2)} s render · {metrics.routeReason}</p>}{renderUrl&&<audio controls src={renderUrl} aria-label="Rendered audio audition"/>}
 </section>{section&&<section className="card"><h3>{kinds[section.kind]} · section revision {section.revision}</h3>
 <button disabled={!engine} onClick={()=>action(()=>{if(engine){apply(replaceSection(engine,song,section.id,song.revision,(section.seed+1)>>>0,section.kind,section.bars));setStatus('Selected section regenerated')}})}>Regenerate selected section</button>
 <div className="transport" style={{marginTop:12}}><button disabled={song.sections[0].id===section.id} onClick={()=>action(()=>apply(editSong(song,song.revision,{type:'moveSection',id:section.id,to:song.sections.findIndex(p=>p.id===section.id)-1})))}>Move earlier</button><button disabled={song.sections[song.sections.length-1].id===section.id} onClick={()=>action(()=>apply(editSong(song,song.revision,{type:'moveSection',id:section.id,to:song.sections.findIndex(p=>p.id===section.id)+1})))}>Move later</button><label>Track <select value={muteTrack} onChange={e=>setMuteTrack(Number(e.target.value))}>{trackNames.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label><button onClick={()=>action(()=>apply(editSong(song,song.revision,{type:'muteTrack',id:section.id,track:muteTrack})))}>Remove track notes</button></div>
 <div className="arrangement-roll" aria-label="Section event timeline">{trackNames.map((name,t)=><div className="roll-row" key={name}><span>{name}</span><div className="roll-grid" style={{gridTemplateColumns:'repeat('+section.bars*16+',minmax(3px,1fr))'}}>{Array.from({length:section.bars*16},(_,i)=><span key={i} className={section.events.some(e=>e.track===t&&e.step<=i&&i<e.step+e.duration)?'filled':''} title={name+' step '+(i+1)}/>)}</div></div>)}</div>
 </section>}</>}
 <section className="card"><h3>Agent Music IR exchange</h3><textarea className="prompt-box" aria-label="Music IR JSON" value={json} onChange={e=>setJson(e.target.value)} placeholder="Paste versioned Music IR"/><button onClick={()=>action(()=>{if(json.length>1500000)throw Error('Import exceeds size limit');apply(validateSong(JSON.parse(json)));setStatus('Music IR imported')})}>Import Music IR</button></section>
 </main>
}
