import {tracks,type Pattern,type Sample} from './engine.ts'
import {flatten,type Song} from './composition.ts'
export const AXIOM_SOURCE='514ab7baf9ab95c7e910c33c90512f93252d0291'
export type PreferenceModel={version:1;features:'rhythm-density-v1';backend:'axiom-cpu';source:string;fixture:false;weights:number[];trainRows:number;validationMse:number;testMse:number;baselineMse:number}
function vector(onsets:number[][],steps:number):number[]{
 const distinct=onsets.map(t=>[...new Set(t)]);const all=distinct.flat();return [1,...distinct.map(t=>t.length/steps),all.length?all.filter(i=>i%4!==0).length/all.length:0]
}
export function patternFeatures(p:Pattern):number[]{return vector(tracks.map(t=>p.tracks[t].flatMap((v,i)=>v?[i]:[])),p.steps)}
export function songFeatures(s:Song):number[]{const {events,steps}=flatten(s);return vector(Array.from({length:4},(_,t)=>events.filter(e=>e.track===t).map(e=>e.step)),steps)}
export function trainingTsv(samples:Sample[]):string{
 return samples.map(s=>[...patternFeatures(s.pattern),(s.rating-1)/4].map(v=>v.toFixed(8)).join('\t')).join('\n')+'\n'
}
export function validateModel(value:unknown):PreferenceModel{
 if(!value||typeof value!=='object')throw Error('Expected model object')
 const m=value as Record<string,unknown>,finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
 if(m.version!==1||m.features!=='rhythm-density-v1'||m.backend!=='axiom-cpu'||m.source!==AXIOM_SOURCE||m.fixture!==false||!Array.isArray(m.weights)||m.weights.length!==6||!m.weights.every(w=>finite(w)&&Math.abs(w)<=4)||!finite(m.trainRows)||!Number.isInteger(m.trainRows)||m.trainRows<4||m.trainRows>66||!finite(m.testMse)||!finite(m.validationMse)||!finite(m.baselineMse)||m.testMse<0||m.validationMse<0||m.baselineMse<=m.testMse)throw Error('Invalid, unqualified or synthetic preference model')
 return {...m,weights:[...m.weights]} as PreferenceModel
}
export function readModel():PreferenceModel|undefined{try{return validateModel(JSON.parse(localStorage.getItem('rhythmic-model-v1')??'null'))}catch{return undefined}}
export function score(m:PreferenceModel,features:number[]):number{
 if(features.length!==6||features.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Invalid feature vector')
 return features.reduce((n,x,i)=>n+x*m.weights[i],0)
}
export function rankCandidates<T>(model:PreferenceModel,candidates:T[],features:(x:T)=>number[]):{selected:T;index:number;score:number;baselineScore:number}{
 if(candidates.length<1||candidates.length>16)throw Error('Invalid candidate count')
 let best=candidates[0],value=score(model,features(best)),index=0;const baselineScore=value
 for(const [i,c] of candidates.slice(1).entries()){const v=score(model,features(c));if(v>value){best=c;value=v;index=i+1}}
 return {selected:best,index,score:value,baselineScore}
}

export function choose<T>(model:PreferenceModel,candidates:T[],features:(x:T)=>number[]):T{return rankCandidates(model,candidates,features).selected}
