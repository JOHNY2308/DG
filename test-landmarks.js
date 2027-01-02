import {landmarks} from './landmarks.js'
import {WorldAnchor} from './world-anchor.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const lock=landmarks(true)
const cloud=Array.from({length:36},(_,id)=>({id,x:id%6*.3,y:0,z:-Math.floor(id/6)*.3}))
lock.update(cloud,0);lock.update(cloud,500)
const camera={x:2,y:1.55,z:0}
for(let t=0;t<45;t++)lock.update(cloud,600+t*16)
assert.deepEqual(lock.apply(camera),camera)
const moved=cloud.map(p=>({...p,x:p.x+(p.id<5?2:.12),y:.08}))
for(let t=0;t<45;t++)lock.update(moved,1600+t*16)
const now=lock.apply({x:2.12,y:1.63,z:0})
assert(Math.hypot(now.x-2,now.y-1.55)<.006)
lock.update([],2500);lock.update(cloud.map(p=>({...p,x:p.x+2})),2600)
assert.deepEqual(lock.apply({x:2.12,y:1.63,z:0}),now)
lock.reset();lock.update(moved,3000);lock.update(moved,3500)
assert.deepEqual(lock.apply({x:2.12,y:1.63,z:0}),now)
if(process.argv[2]){
 const rows=JSON.parse(fs.readFileSync(process.argv[2])).rows.filter(r=>r.rendered&&r.origin)
 const world=new WorldAnchor()
 const err=rows.map(({origin,camera})=>{
  world.origin=origin
  const [x,z]=world.project(world.player(camera))
  return Math.hypot(x-camera.x,z-camera.z)
 })
 assert(rows.length>0&&Math.max(...err)<1e-5)
 console.log(rows.length,Math.max(...err))
}
