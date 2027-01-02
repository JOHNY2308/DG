import assert from 'node:assert/strict'
import {toggle,verticalFit,gyroCheck,motionFilter,planeMedian,available,methods} from './wall8/lab.js'
import {consensus} from './wall8/rolling.js'
assert.equal(available.length,17);assert.equal(methods.length,26)
assert.deepEqual(toggle([1,3],5,true,false),[1,5])
assert.deepEqual(toggle([2,15],17,true,false),[2,17])
assert.deepEqual(toggle([2],7,true,true),[7])
assert.equal(verticalFit(1,.5,1,1.5,.6),1.8)
assert.equal(verticalFit(1,.5,1.2,1.5,.6),null)
const lock=consensus()
for(let i=0;i<60;i++)lock.update(Array.from({length:40},(_,id)=>({id,x:id%8*.2+(i? (id<10?.5:.08):0),y:0,z:Math.floor(id/8)*.2})))
assert.ok(Math.abs(lock.apply({x:.08,y:0,z:0}).x)<.006)
const g=gyroCheck(),imu={time:0,gyro:[0,0,90]}
g({x:0,y:0,z:0,w:1},0,imu)
assert.ok(Math.abs(g({x:0,y:Math.sin(Math.PI/40),z:0,w:Math.cos(Math.PI/40)},100,imu).cameraDegSec-90)<.00001)
const med=planeMedian();for(const y of [0,0,0,.07])assert.equal(med({hit:{y}}).hit.y,0)
const filter=motionFilter([15])
for(let i=0;i<20;i++)assert.equal(filter({x:i===19?.01:0,y:0,z:0},30*i,{time:30*i,gyro:[0,0,0],accel:[0,0,0]}).x,0)
const euro=motionFilter([17]);euro({x:0,y:0,z:0},0);assert.ok(euro({x:.01,y:0,z:0},30).x<.01)
