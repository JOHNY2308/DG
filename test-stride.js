import {evaluate,scaled} from './stride.js'
import assert from 'node:assert/strict'
const path=(...a)=>a.map(x=>({x,y:1,z:0}))
const [a,b,c,d]=path(0,.8,0,.8)
const check=evaluate([a,b,c,d])
assert.ok(check.ok)
assert.equal(scaled(b,a,check.factor).x,2)
assert.equal(scaled(b,a,check.factor).y,1)
for(const route of [path(0,0,0,0),path(0,.8,.5,.9),path(0,.8,0,1.8)])assert.equal(evaluate(route).ok,false)
import {setupStride} from './stride.js'
const els={}
globalThis.document={getElementById:id=>els[id]??={hidden:true}}
const session=new EventTarget()
let factor
session.correctStride=k=>factor=k
const frame=setupStride(session,()=>{})
els.strideOpen.onclick()
for(const p of [a,b,c,d,a]){frame(p);els.strideStep.onclick()}
assert.equal(factor,2.5)
session.dispatchEvent(new Event('end'))
assert.ok(els.strideBox.hidden)
