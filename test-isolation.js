import assert from 'node:assert/strict'
import {readFileSync as read,existsSync} from 'node:fs'
import {floorChoices} from './wall8/cloud.js'
const p={x:0,y:1.5,z:0},d={x:0,y:-.8,z:-.6}
const cloud=drop=>Array.from({length:81},(_,i)=>({x:(i%9-4)*.08,z:-drop*.75+(Math.floor(i/9)-4)*.08,y:1.5-drop}))
const fits=floorChoices([...cloud(1.92),...cloud(.85)],p,d,1.5)
assert.equal(fits.length,2)
assert.ok(Math.abs(fits[0].hit.y+.42)<.01)
assert.equal(floorChoices(cloud(1.92).slice(0,8),p,d,1.5).length,0)
assert.equal(floorChoices(cloud(1.5),p,{...d,y:0},1.5).length,0)
for(const dir of ['wall8/','classic485/','']){
 const seen=new Set()
 function visit(f){
  if(seen.has(f))return
  seen.add(f)
  const s=read(dir+f,'utf8')
  if(dir==='wall8/')assert.ok(!s.includes('navigator.xr.requestSession'))
  else assert.ok(!s.includes('openWall('))
  for(const [,dep] of s.matchAll(/(?:from\s*|import\()['"]\.\/([\w.-]+\.js)/g))visit(dep)
 }
 visit('xr.js')
 if(dir!=='classic485/')visit('app.js')
 console.log(dir||'webxr',seen.size)
}
