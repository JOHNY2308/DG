import {inspectGround,reanchorFloor} from './ground.js'
import {syncCamera} from './wall8/wall.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const rows=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])).rows.filter(r=>r.camera&&r.rawTracking):[1.1,1.9,5.13].map(y=>({floor:.6,rawTracking:{position:{x:1,y,z:2},status:'NORMAL'}}))
const cam={position:{set(x,y,z){Object.assign(this,{x,y,z})}},updateMatrixWorld(){}}
for(const {rawTracking:r,floor} of rows){
 syncCamera(cam,{position:r.position,trackingStatus:r.status})
 inspectGround(cam.position,floor,{source:'reference',value:1.5})
 for(const k of ['x','y','z'])assert.equal(cam.position[k],r.position[k])
}
assert.equal(reanchorFloor(.6,{y:5.13},1.5,false),.6)
assert.equal(reanchorFloor(.6,{y:5.13},1.5,true),3.63)
assert.ok(inspectGround({y:.53},.6).invalid)
console.log(rows.length,'samples OK')
