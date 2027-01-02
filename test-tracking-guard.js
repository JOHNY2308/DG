import assert from 'node:assert/strict'
import fs from 'node:fs'
import {trackingGuard} from './tracking-guard.js'
const p=(x=0,y=1.5,z=0)=>({x,y,z})
let g=trackingGuard()
assert.equal(g.inspect(0,null).fallback,false)
assert.equal(g.inspect(11900,null).fallback,false)
assert.equal(g.inspect(12000,null).fallback,true)
g=trackingGuard()
assert.equal(g.inspect(0,p()).ok,true)
for(let i=1;i<=30;i++)assert.equal(g.inspect(i*100,p(i*.13)).ok,true)
assert.equal(g.inspect(3100,p(9,8,1)).ok,false)
assert.equal(g.inspect(3200,p(4)).ok,true,'brief bad pose must not poison last accepted pose')
assert.equal(g.inspect(3300,null).fallback,false)
assert.equal(g.inspect(3400,p(4.1)).ok,true)
assert.equal(g.inspect(3500,p(8,10)).ok,false)
let fallback=false
for(let t=3600;t<11000;t+=100){const r=g.inspect(t,p(8,10));assert.equal(r.ok,false);if(r.fallback){fallback=true;break}}
assert.ok(fallback,'persistent bad poses must stop AR')
g=trackingGuard();g.inspect(0,p())
let invalid
for(let i=1;i<=50;i++){const r=g.inspect(i*100,p(0,1.5+i*.08));if(!r.ok){invalid=r;break}}
assert.equal(invalid.reason,'vertical-drift')
// Exact supplied session log, replay raw NORMAL pose and missing pose as recorded.
if(process.argv[2]){
 g=trackingGuard()
 const rows=JSON.parse(fs.readFileSync(process.argv[2])).rows.filter(r=>r.event==='room-check')
 let fail=null,ok=0,bad=0
 for(const r of rows){
  const v=g.inspect(r.time,r.rawTracking?.position??null)
  if(v.ok)ok++;else bad++
  if(v.fallback){fail={t:r.time-rows[0].time,reason:v.reason,raw:r.rawTracking?.position};break}
 }
 assert.ok(ok>0);assert.ok(fail,'recorded bad session must not run forever')
 console.log({ok,bad,fallbackAtSec:fail.t/1000,reason:fail.reason})
}

// Recover longer interruptions without moving world; reject a translated or
// scaled cloud even if the new raw trajectory looks plausible.
const fixedPoints=Array.from({length:20},(_,i)=>({id:i,x:(i%5)*.4,y:0,z:Math.floor(i/5)*.4}))
const simulate=points=>{
 const g=trackingGuard()
 g.inspect(0,p(),fixedPoints)
 for(let t=100;t<=4000;t+=100)assert.equal(g.inspect(t,null).fallback,false)
 return g.inspect(4100,p(2),points)
}
assert.equal(simulate(fixedPoints).continuity,true)
assert.equal(simulate(fixedPoints.map(p=>({...p,x:p.x+1}))).ok,false)
assert.equal(simulate(fixedPoints.map(p=>({...p,x:p.x*1.3,z:p.z*1.3}))).ok,false)
assert.equal(simulate([]).ok,false)
assert.equal(simulate(fixedPoints.slice(0,8)).ok,false)
console.log('Tracking: short/long interruption, fixed landmarks, shifted/scale changed clouds, timeout OK')
