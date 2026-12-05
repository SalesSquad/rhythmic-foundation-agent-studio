// Route evidence applies only to the same kernel, workload bucket and runtime build.
// This browser has only a local Rust/Wasm executor. Evidence alone never grants admission.
export type Route='wasm-cpu'|'native-cpu'|'metal'|'ane'|'upcloud'
export type Measurement={route:Route;kernel:string;build:string;bucket:string;observedAt:number;p95Ms:number;maxError:number;calls:number}
export function selectRoute(request:{kernel:string;build:string;bucket:string;now:number;errorLimit:number},available:readonly Route[],evidence:readonly Measurement[]):{route:Route;reason:string}{
 if(!available.includes('wasm-cpu'))throw Error('No safe local fallback')
 if(!Number.isFinite(request.now)||!Number.isFinite(request.errorLimit)||request.errorLimit<0)throw Error('Invalid routing request')
 // A null entry marks a duplicated valid route permanently. Keep at most one
 // entry per admitted route rather than rescanning the entire evidence array.
 const admitted=new Set(available)
 const byRoute=new Map<Route,Measurement|null>()
 for(const e of evidence){
  if(!(admitted.has(e.route)&&e.kernel===request.kernel&&e.build===request.build&&e.bucket===request.bucket&&Number.isFinite(e.observedAt)&&e.observedAt<=request.now&&request.now-e.observedAt<=86400000&&Number.isInteger(e.calls)&&e.calls>=20&&Number.isFinite(e.p95Ms)&&e.p95Ms>0&&Number.isFinite(e.maxError)&&e.maxError>=0&&e.maxError<=request.errorLimit))continue
  byRoute.set(e.route,byRoute.has(e.route)?null:e)
 }
 const unique=[...byRoute.values()].filter((e):e is Measurement=>e!==null)
 const cpu=unique.find(e=>e.route==='wasm-cpu')
 if(!cpu)return {route:'wasm-cpu',reason:'unmeasured local baseline; accelerator disabled'}
 const best=[...unique].sort((a,b)=>a.p95Ms-b.p95Ms||a.route.localeCompare(b.route))[0]
 if(best.route!=='wasm-cpu'&&best.p95Ms<cpu.p95Ms*.85)return {route:best.route,reason:'qualified same-workload p95 improvement'}
 return {route:'wasm-cpu',reason:'local baseline retained; no qualified 15% improvement'}
}
