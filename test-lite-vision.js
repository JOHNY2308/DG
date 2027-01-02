import assert from 'node:assert/strict'
import {FloorTracker,solveGround,optics,cameraFor} from './lite-vision.js'
import {pose,quaternionPose} from './sensors.js'
const w=212,h=380,f=230
const height=1.5
// Deterministic textured planar scene rendered with known camera poses.
// This is a geometric test, not a physical camera measurement.
function hash(x,y){let v=Math.imul(x,73856093)^Math.imul(y,19349663);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295}
function noise(x,y){const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v}
function image(p,blank=false){
 const cam=cameraFor(p,w,h,f),data=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [e,u,n]=cam.toGeo((x-w/2)/f,(h/2-y)/f,1)
  if(blank||u>-.08){data[y*w+x]=95;continue}
  const E=p.e-e*p.height/u,N=p.n-n*p.height/u
  data[y*w+x]=Math.round(30+150*noise(E*17,N*17)+70*noise(E*5,N*5))
 }
 return {w,h,data}
}
let t=new FloorTracker(height),p={e:0,n:0,height,heading:12,pitch:-36,roll:0},time=0
let r=t.step(image(p),p,f,time);assert.equal(r.status,'tracking');assert.ok(r.count>=14)
for(let i=1;i<=12;i++){
 p={...p,e:i*.035,n:i*.045,heading:12+i*.8,pitch:-36+i*.1,roll:i*.12};time+=120
 r=t.step(image(p),p,f,time)
 console.log('frame',i,r.status,r.count,r.e.toFixed(2),r.n.toFixed(2),r.height.toFixed(2))
 assert.equal(r.status,'tracking');assert.ok(Math.hypot(r.e-p.e,r.n-p.n)<.15)
}
const last={...r}
r=t.step(image(p,true),p,f,time+100);assert.equal(r.status,'lost');assert.equal(r.e,last.e)
r=t.step(image(p),p,f,time+220);assert.equal(r.status,'tracking');assert.ok(Math.hypot(r.e-p.e,r.n-p.n)<.15)
r=t.step(image(p,true),p,f,time+3000);assert.equal(r.status,'returning')
assert.equal(t.step(image(p),p,f,time+3200).status,'returning')
assert.equal(t.step(image(p),p,f,time+3300).status,'tracking')
assert.equal(t.step(image(p,true),p,f,time+19000).status,'reanchor')
t.reset(height)
p={e:0,n:0,height,heading:12,pitch:-45,roll:0};time=5000
assert.equal(t.step(image(p,true),p,f,time).status,'texture')
assert.equal(t.step(image(p),p,f,time+100).status,'tracking')
for(let i=1;i<=5;i++){p={...p,height:height-i*.035,heading:12+i*1.1};r=t.step(image(p),p,f,time+100+i*120);assert.equal(r.status,'tracking');assert.ok(Math.abs(r.height-p.height)<.10);assert.ok(Math.hypot(r.e,r.n)<.11)}
// A walk long enough to replace most of the initial feature set.
t.reset(height);p={e:0,n:0,height,heading:0,pitch:-35,roll:0};time=7000
assert.equal(t.step(image(p),p,f,time).status,'tracking')
for(let i=1;i<=28;i++){
 p={...p,e:i*.025,n:i*.10,heading:i*.35};r=t.step(image(p),p,f,time+i*120)
 assert.equal(r.status,'tracking','walk '+i);assert.ok(Math.hypot(r.e-p.e,r.n-p.n)<.23,'walk drift '+i)
}
console.log('2.9 m synthetic walk with refreshed features',r.e.toFixed(2),r.n.toFixed(2))
const prior={e:0,n:0,height:1.5,yaw:0}
const pairs=Array.from({length:24},(_,i)=>{const ray=[(i%6-2.5)*.25,Math.floor(i/6)*.3+.6];return {ray,world:i%5===0?[5,-4]:[.12+1.5*ray[0],.07+1.5*ray[1]]}})
r=solveGround(pairs,prior,.15);assert.ok(r);assert.ok(Math.abs(r.e-.12)<1e-8&&Math.abs(r.n-.07)<1e-8)
assert.equal(solveGround(pairs.map(p=>({...p,world:[p.world[0]+10,p.world[1]]})),prior,.15),null)
assert.ok(Math.abs(optics(200,400,720,1280,72)-400/(2*Math.tan(36*Math.PI/180)))<1e-8)
assert.ok(Math.abs(pose(0,90,0).roll)<1e-8);assert.ok(Math.abs(quaternionPose([Math.SQRT1_2,0,0,Math.SQRT1_2]).roll)<1e-8)
console.log('Planar tracker: translation, yaw/pitch/roll, height, missing frames, relocalization, outliers, jump rejection OK')
