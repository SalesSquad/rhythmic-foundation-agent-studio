import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyPattern} from '../src/engine.ts'
import {patternFeatures,trainingTsv,validateModel,choose,AXIOM_SOURCE} from '../src/preferences.ts'
const fixture={version:1,features:'rhythm-density-v1',backend:'axiom-cpu',source:AXIOM_SOURCE,fixture:false,weights:[0,1,0,0,0,0],trainRows:10,validationMse:.02,testMse:.01,baselineMse:.03}
test('feature rows use normalized density and offbeat share',()=>{
 const p=emptyPattern();p.tracks.kick[1]=true;p.tracks.kick[4]=true
 assert.deepEqual(patternFeatures(p),[1,.125,0,0,0,.5])
 assert.equal(trainingTsv([{pattern:p,rating:5,taughtAt:'2026-12-04'}]),'1.00000000\t0.12500000\t0.00000000\t0.00000000\t0.00000000\t0.50000000\t1.00000000\n')
})
test('unqualified weights rejected and imported model actually reranks',()=>{
 const m=validateModel(fixture),a=emptyPattern(),b=emptyPattern();b.tracks.kick[4]=true
 assert.equal(choose(m,[a,b],patternFeatures),b)
 for(const x of [{...fixture,fixture:true},{...fixture,weights:[Infinity,0,0,0,0,0]},{...fixture,source:'fake'},{...fixture,testMse:.04}])assert.throws(()=>validateModel(x))
})
