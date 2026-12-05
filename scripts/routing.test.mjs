import test from 'node:test'
import assert from 'node:assert/strict'
import {selectRoute} from '../src/routing.ts'
const req={kernel:'pcm48',build:'x',bucket:'20bars',now:100000000,errorLimit:.001}
const e=(route,p95Ms)=>({route,p95Ms,kernel:req.kernel,build:req.build,bucket:req.bucket,observedAt:req.now-10,maxError:.0001,calls:30})
test('only admitted, matching, fresh measured routes with material gain',()=>{
 assert.equal(selectRoute(req,['wasm-cpu'],[e('wasm-cpu',100),e('metal',1)]).route,'wasm-cpu')
 assert.equal(selectRoute(req,['wasm-cpu','metal'],[e('wasm-cpu',100),e('metal',70)]).route,'metal')
 assert.equal(selectRoute(req,['wasm-cpu','metal'],[e('wasm-cpu',100),e('metal',90)]).route,'wasm-cpu')
 for(const m of [{...e('metal',1),build:'wrong'},{...e('metal',1),observedAt:0},{...e('metal',1),maxError:.01},{...e('metal',1),calls:2}])assert.equal(selectRoute(req,['wasm-cpu','metal'],[e('wasm-cpu',100),m]).route,'wasm-cpu')
 assert.equal(selectRoute(req,['wasm-cpu','ane'],[e('ane',1)]).route,'wasm-cpu')
 assert.equal(selectRoute(req,['wasm-cpu','metal'],[e('wasm-cpu',100),e('metal',1),e('metal',500)]).route,'wasm-cpu')
 assert.throws(()=>selectRoute(req,['metal'],[e('metal',1)]))
})
test('duplicate evidence stays disqualified; invalid duplicates do not poison a route',()=>{
 const available=['wasm-cpu','metal','ane']
 const cpu=e('wasm-cpu',100), metal=e('metal',10), ane=e('ane',20)
 assert.equal(selectRoute(req,available,[cpu,metal,metal,metal,ane]).route,'ane')
 assert.equal(selectRoute(req,available,[cpu,metal,{...metal,calls:1},ane]).route,'metal')
 assert.equal(selectRoute(req,available,[cpu,cpu,metal]).route,'wasm-cpu')
 assert.equal(selectRoute(req,available,[cpu,e('metal',10),e('ane',10)]).route,'ane')
 assert.equal(selectRoute(req,available,[cpu,e('metal',85)]).route,'wasm-cpu')
 const duplicates=Array.from({length:25000},()=>metal)
 assert.equal(selectRoute(req,available,[cpu,...duplicates,ane]).route,'ane')
})
