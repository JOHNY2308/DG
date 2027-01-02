import {spatialStart} from './spatial-start.js'
import assert from 'node:assert/strict'
const points=Array.from({length:25},(_,id)=>({id,x:id*.04,y:0,z:-2}))
let time=0,gate=spatialStart()
function run(x,cloud=points,gyro=null,skip=false){return gate(time+=40,x==null?null:{x,y:1.55,z:0},cloud,gyro,skip)}
assert.equal(run(null,points,null,true).ready,false)
assert.equal(run(0,[]).step,'detail')
for(let i=0;i<60;i++)assert.equal(run(0,points,[0,45,0]).step,'move')
assert.equal(run(.21).step,'back')
for(let i=0;i<25;i++)assert.equal(run(0,points,[25,0,0]).ready,false)
for(let i=0;i<13;i++)assert.equal(run(0).ready,false)
assert.equal(run(0).ready,false)
assert.equal(run(0).step,'ready')
run(null);run(0);run(.19)
assert.equal(run(0,points.map(p=>({...p,y:.15}))).step,'restart')
run(0);run(.2);run(null);assert.equal(run(0).step,'move')
assert.equal(run(0,[],null,true).step,'skip')
