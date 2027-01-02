import assert from 'node:assert/strict'
import {syncCamera} from './wall8/wall.js'
import {WorldAnchor} from './world-anchor.js'
const p={x:0,y:1.5,z:0,set(x,y,z){Object.assign(this,{x,y,z})}}
const cam={position:p,updateMatrixWorld(){}}
const world=new WorldAnchor(),tee=[55,37],basket=[55.001,37]
world.bind(tee,p,0)
const targets=()=>[world.project(tee),world.project(basket)]
const fixed=targets()
for(let i=1;i<=60;i++){
 const status=i===25?'LIMITED':'NORMAL'
 const result=syncCamera(cam,{position:{x:i/20,y:1.5,z:0},trackingStatus:status})
 assert.equal(result===null,i===25)
 assert.deepEqual(targets(),fixed)
}
assert.equal(p.x,3)
assert.equal(world.project(tee)[0]-p.x,-3)
console.log('XR8 simulated 3 m walk OK')
