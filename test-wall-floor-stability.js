import assert from 'node:assert/strict'
import {FloorStability,commonFloorShift,verticalIMU,rebindFloor} from './wall8/floor-stability.js'
import {trackingGuard} from './wall8/tracking-guard.js'
import {heightControl} from './wall8/height65.js'
const base=Array.from({length:36},(_,id)=>({id,x:(id%6-2.5)*.12,y:0,z:(Math.floor(id/6)-2.5)*.12-1.5}))
const shifted=dy=>base.map(p=>({...p,y:p.y+dy}))
const feed=(m,time,y,points=base,status='NORMAL',imu=null)=>m.step({time,raw:{x:0,y,z:0},pose:{x:0,y,z:0},points,status,imu})
for(const compensate of [false,true]){
 const m=new FloorStability({compensate});feed(m,0,1.5);m.estimate(0,0);feed(m,10,1.5)
 let r=feed(m,20,2.4,shifted(.12));assert.equal(r.needsRebind,true);assert.equal(r.applied,0);assert.equal(r.confirmed,false)
 m.beginScan();feed(m,30,1.5);assert(m.confirm({x:0,y:0,z:-1.5,normalY:1},30));assert(m.reference.size>=10)
 for(let i=1;i<=35;i++){r=feed(m,30+i*50,1.5+i*.05);assert.equal(r.needsRebind,false);assert.equal(r.applied,0)}
 assert(r.corrected.y>3&&r.height>3);assert.equal(r.confidence,'confirmed')
 r=feed(m,1810,4.2,[]);assert(r.needsRebind);assert.equal(r.applied,0)
 m.beginScan();feed(m,1850,2.5,shifted(1));m.confirm({x:0,y:1,z:-1.5,normalY:1},1850);r=feed(m,1900,2.5,shifted(1));assert.equal(r.confidence,'confirmed');assert.equal(r.height,1.5)
 const old=m.plane;m.beginScan();feed(m,1950,2.5,shifted(1));m.cancelScan();assert.deepEqual(m.plane,old)
}
const m=new FloorStability({compensate:true});feed(m,0,1.5);m.confirm({x:0,y:0,z:-1.5,normalY:1},0)
let r;for(let i=1;i<100;i++){r=feed(m,i*50,1.62,shifted(.12));assert(Math.abs(r.appliedDelta)<=.002251);assert(!r.needsRebind)}
assert(r.applied<-.09&&r.applied>-.14);assert(r.appliedFrames>0);assert.equal(r.corrected.x,0);assert.equal(r.corrected.z,0)
const before=r.applied;m.beginScan();for(let i=100;i<120;i++){r=feed(m,i*50,1.62,shifted(.2));assert.equal(r.applied,before)}assert.equal(r.confidence,'scanning')
const noEvidence=new FloorStability({compensate:true});feed(noEvidence,0,1.5);noEvidence.confirm({x:0,y:0,z:-1.5,normalY:1},0)
for(let i=1;i<40;i++){r=feed(noEvidence,i*50,1.6,shifted(.12).map((p,j)=>({...p,id:j+100})));assert.equal(r.applied,0)}
const classic=new FloorStability();feed(classic,0,1.5);classic.confirm({x:0,y:0,z:-1.5,normalY:1},0)
for(let i=1;i<30;i++)r=feed(classic,i*50,1.6,shifted(.12));assert(r.needsRebind);assert.equal(r.applied,0)
assert.equal(commonFloorShift(m.reference,shifted(.12).map(p=>({...p,x:p.x+.3}))).reason,'floor-geometry-changed')
assert.equal(verticalIMU({time:0,accel:[0,0,2],gravityIncluded:[0,0,12]},50).acceleration,2)
assert.equal(verticalIMU({time:0,accel:[0,0,2],gravityIncluded:[0,0,12]},300),null)
const storage=new Map(),api=()=>({getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)})
let h=heightControl('park-42',api);for(const [k,v] of [['tee-1',-1700],['tees',37],['park',-21]]){h.begin(k);h.change(v);h.save()}
const snap=h.snapshot(1),origin={x:7,z:9,offset:22},prior={trim:.07,origin,offset:22,visual:snap}
const bound=rebindFloor({x:5,y:2,z:6},.5,prior);assert.equal(bound.datum,1.5);assert.equal(bound.origin,origin);assert.equal(bound.trim,.07);assert.equal(bound.visual,snap)
h=heightControl('park-42',api);assert.deepEqual(h.snapshot(1),snap);assert.equal(h.offset(1,'tee'),-16.84);assert.equal(h.offset(2,'tee'),.16);assert.equal(h.offset(1,'basket'),-.21)
const guard=trackingGuard(true,{verticalMonitor:true});assert(guard.inspect(0,{x:0,y:1.5,z:0},[]).ok);for(let i=1;i<=25;i++)assert(guard.inspect(i*100,{x:0,y:1.5+i*.1,z:0},[]).ok);assert(!guard.inspect(2600,{x:4,y:4,z:0},[]).ok)
console.log('PASS floor stability: no unsupported or Classic correction, intentional 3m raise, explicit rebind/cancel, small verified Fusion translation, independent XY anchor, unlimited persisted offsets, horizontal guard')
