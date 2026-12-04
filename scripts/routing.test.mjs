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
