import {turnAssist} from './wall8/turn.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
for(const sign of [-1,1,0]){
 const a=turnAssist();let r
 for(let t=0;t<=6000;t+=20){
  const u=-sign*Math.PI*.75*Math.min(t,5000)/5000
  a.sample({time:t,gyro:[0,t<=5000?-72*sign:0,0],gravityIncluded:[0,9.8,0]})
  r=a.update({x:3,z:2},{x:0,y:Math.sin(u),z:0,w:Math.cos(u)},t)
 }
 assert.ok(Math.abs(r.angle-sign*90)<2)
 assert.deepEqual(a.point({x:3,z:2}),{x:3,z:2})
}
for(const file of process.argv.slice(2)){
 const a=turnAssist();let r
 for(const f of JSON.parse(fs.readFileSync(file)).rows.filter(f=>f.rendered?.tee)){
 if(!f.imu)continue;a.sample(f.imu);r=a.update(f.camera,f.rawTracking.rotation,f.imu.time)
 }
 console.log(file.slice(-12),r.angle)
}
