import assert from 'node:assert/strict'
import {liteCamera,teePadGeometry,teeWorldYaw} from './field-geometry.js'
import {destinationPoint} from './placement.js'
import {worldVector} from './spatial.js'
const tee=[55.71,37.54],origin=destinationPoint(tee,180,4)
for(const az of [0,45,90,135,180,225,270,315]){
 const basket=destinationPoint(tee,az,100),hole={tee,basket}
 for(const off of [0,37,-110]){
  // A local -Z vector rotated by actual Three.js angle must face basket.
  const y=teeWorldYaw(tee,basket,off),[x,z]=worldVector(az,1,off)
  assert.ok(Math.abs(-Math.sin(y)-x)<1e-6&&Math.abs(-Math.cos(y)-z)<1e-6)
 }
 const cam=liteCamera(0,-12,390,844,1.5),pad=teePadGeometry(cam,origin,hole)
 assert.ok(pad&&pad.vertices.length===4)
 assert.ok(pad.front&&pad.back)
 if(az===90)assert.ok(pad.front.x>pad.back.x,'east-pointing tee points right, not toward the phone')
 if(az===270)assert.ok(pad.front.x<pad.back.x,'west-pointing tee points left')
 if(az===0)assert.ok(pad.front.y<pad.back.y,'forward target')
 if(az===180)assert.ok(pad.front.y>pad.back.y,'backward target')
}
const near=teePadGeometry(liteCamera(0,-35,390,844),tee,{tee,basket:destinationPoint(tee,0,100)})
assert.ok(near&&near.vertices.length>=3&&near.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)))
