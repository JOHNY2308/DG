import {patch,consistency} from './cloud.js'
import assert from 'node:assert/strict'
const p={x:0,y:1.5,z:0},d={x:0,y:-.707,z:-.707}
const a=Array.from({length:81},(_,i)=>({id:i,x:(i%9-4)*.14,y:Math.sin(i)*.01,z:-1.5+(Math.floor(i/9)-4)*.14}))
const wall=a.map(v=>({...v,x:0,y:v.x+.3}))
assert.equal(patch(wall,p,d),null)
assert.equal(patch(a.slice(0,8),p,d),null)
assert.equal(patch(a,p,{...d,y:0}),null)
assert.ok(Math.abs(patch([...a,...wall],p,d).hit.y)<.03)
const check=consistency()
check(a,0);assert.equal(check(a,1),1)
assert.ok(Math.abs(check(a.map(v=>({...v,x:v.x*1.25,y:v.y*1.25,z:v.z*1.25})),2)-1.25)<.001)
