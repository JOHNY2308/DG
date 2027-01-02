import assert from 'node:assert/strict'
import fs from 'node:fs'
import {guidedSpatialStart} from './spatial-start.js'
const p=(x,z=0,y=.36)=>({x,y,z})
let t=0,g=guidedSpatialStart()
const tick=(pos,action=null)=>g(t+=100,pos,[{}],null,action)
const settle=pos=>{let v;for(let i=0;i<5;i++)v=tick(pos);return v}
assert.equal(tick(null).step,'engine')
assert.equal(settle(p(0)).canCapture,true)
assert.equal(tick(p(0),'measure').step,'a')
assert.equal(tick(p(0),'capture').step,'b')
settle(p(.02))
assert.match(tick(p(.02),'capture').error,/почти не видит/)
settle(p(.10))
assert.equal(tick(p(.10),'capture').step,'c')
settle(p(.05))
assert.match(tick(p(.05),'capture').error,/Возврат/)
settle(p(.005))
const calibrated=tick(p(.005),'capture')
assert.equal(calibrated.ready,true)
assert.equal(calibrated.factor,10)
assert.equal(calibrated.measured,.1)
assert.ok(calibrated.closure<.01)
g=guidedSpatialStart();settle(p(0));tick(p(0),'measure');tick(p(0),'capture');tick(null)
assert.equal(tick(p(0)).step,'intro')
settle(p(0));assert.equal(tick(p(0),'skip').factor,1)
// Replay the original 5.5 startup log, without a fictitious ground-truth distance.
if(process.argv[2]){
 const rows=JSON.parse(fs.readFileSync(process.argv[2])).rows
 const checks=rows.filter(v=>v.event==='room-check')
 const gate=guidedSpatialStart()
 let readyCount=0,skip
 for(const r of checks){
  const pos=r.rawTracking?.status==='NORMAL'?r.rawTracking.position:null
  const result=gate(r.time,pos,Array(r.info.n).fill({}),r.imu?.gyro)
  if(result.step==='intro'&&result.canCapture){readyCount++;skip={time:r.time,pos,gyro:r.imu?.gyro}}
 }
 assert.ok(readyCount>0)
 const result=gate(skip.time+10,skip.pos,[],skip.gyro,'skip')
 // Replay end may have gone invalid. The criterion is at least one usable capture window.
 console.log('Original check rows:',checks.length,'usable intro frames:',readyCount,'raw peak:',Math.max(...checks.map(v=>v.info.peak||0)))
}
