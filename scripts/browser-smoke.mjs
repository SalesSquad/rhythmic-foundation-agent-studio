import {spawn} from 'node:child_process'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,extname} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const chrome=process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile=await mkdtemp(join(tmpdir(),'rhythmic-browser-'))
const dist=resolve('dist')
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'}
const server=createServer(async(req,res)=>{
  try{const p=new URL(req.url,'http://localhost').pathname;let f=resolve(dist,'.'+p);if(!f.startsWith(dist+'/')&&f!==dist)throw Error('path');if(p==='/'||p==='/agent'||p==='/arrangement')f=join(dist,'index.html');const b=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port
const child=spawn(chrome,['--headless','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'})
let ws
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await sleep(100)}throw Error('Timed out')}
try{
 const port=await until(async()=>Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]))
 const page=await until(async()=>(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page'))
 ws=new WebSocket(page.webSocketDebuggerUrl)
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})})
 let id=0;const pending=new Map()
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result)}})
 function send(method,params={}){return new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}))})}
 async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 await send('Page.navigate',{url})
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent==='Rust engine ready'"))
 assert.equal(await evaluate("document.querySelectorAll('.step').length"),64)
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Generate').click()")
 await until(()=>evaluate("document.querySelectorAll('.step').length===128"))
 assert.ok(await evaluate("document.querySelectorAll('.step.on').length>0"))
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='5').click()")
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Teach pattern').click()")
 await until(()=>evaluate("JSON.parse(localStorage.getItem('rhythmic-samples-v2')).length===1"))
 await send('Page.reload')
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent==='Rust engine ready'"))
 assert.equal(await evaluate("document.querySelectorAll('.step').length"),128)
 assert.ok(await evaluate("[...document.querySelectorAll('button')].some(x=>x.textContent==='Export examples (1)')"))
 await evaluate("(()=>{const t=document.querySelector('[aria-label=\"Agent pattern JSON\"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'{\"bpm\":0}');t.dispatchEvent(new Event('input',{bubbles:true}));return true})()")
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Import pattern').click()")
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent.includes('Invalid')"))
 assert.equal(await evaluate("document.querySelectorAll('.step').length"),128)
 console.log('PASS: Chrome WebAssembly boot, generate 32 steps, teach, reload persistence, invalid import rejection')
 await send('Page.navigate',{url:url+'/arrangement'})
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent==='Composition engine ready'"))
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Compose song').click()")
 const initial=await until(()=>evaluate("JSON.parse(localStorage.getItem('rhythmic-song-v1'))"))
 assert.equal(initial.sections.length,6);assert.equal(initial.sections.reduce((n,s)=>n+s.bars,0),20)
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Chorus · 4 bars').click()")
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Regenerate selected section').click()")
 const edited=await until(()=>evaluate("(()=>{const s=JSON.parse(localStorage.getItem('rhythmic-song-v1'));return s.revision===1?s:null})()"))
 assert.deepEqual(edited.sections.filter(s=>s.id!=='s3'),initial.sections.filter(s=>s.id!=='s3'))
 assert.equal(edited.sections[2].revision,1)
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Move earlier').click()")
 const moved=await until(()=>evaluate("(()=>{const s=JSON.parse(localStorage.getItem('rhythmic-song-v1'));return s.revision===2?s:null})()"))
 assert.equal(moved.sections[1].id,'s3')
 await send('Page.reload')
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent==='Composition engine ready'"))
 assert.deepEqual(await evaluate("JSON.parse(localStorage.getItem('rhythmic-song-v1'))"),moved)
 await evaluate("(()=>{const t=document.querySelector('[aria-label=\"Music IR JSON\"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'{\"version\":99}');t.dispatchEvent(new Event('input',{bubbles:true}));return true})()")
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Import Music IR').click()")
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent.includes('Invalid')"))
 assert.deepEqual(await evaluate("JSON.parse(localStorage.getItem('rhythmic-song-v1'))"),moved)
 console.log('PASS: Chrome arrangement generation, isolated section replacement, reorder, reload and invalid import')
 await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile})
 await evaluate("[...document.querySelectorAll('button')].find(x=>x.textContent==='Export WAV').click()")
 await until(()=>evaluate("document.querySelector('[role=status]')?.textContent==='WAV rendered'"))
 const wav=await until(async()=>{const b=await readFile(join(profile,'mix.wav'));return b.length>44?b:null})
 assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),48000);assert.equal(wav.readUInt16LE(34),24)
 assert.equal(wav.readUInt32LE(40),1920000*6);assert.ok(await evaluate("document.querySelector('[aria-label=\"Rendered audio audition\"]')?.src.startsWith('blob:')"))
 console.log('PASS: actual Chrome Web Worker WAV rendering and download')
}finally{ws?.close();child.kill();server.close();await sleep(400);await rm(profile,{recursive:true,force:true})}
