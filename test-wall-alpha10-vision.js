import assert from 'node:assert/strict'
import {visualMapper} from './wall8/local-visual-worker.js'
import {VisualCorrection} from './wall8/local-visual-control.js'
import {planePoint,projectPixel,solveVisual} from './wall8/local-visual.js'
import {plane,projection,quaternion,frame,image,rand} from './tests65/alpha10-vision-fixture.js'
const p=[0,1.45,0],m=frame(p),moved=[.20,1.61,.12],f=frame(moved,quaternion(-51,4),400)
const matches=[]
for(let x=-.7;x<=.7;x+=.14)for(let z=-2.2;z<=-.6;z+=.14){
 const pp=[x,0,z],i=projectPixel(pp,moved,f);if(i&&i.every((a,k)=>a>=12&&a<(k?f.h:f.w)-12))matches.push({world:pp,pixel:i.map(a=>a+.30*(rand()-.5))})
}
const exact=solveVisual(matches,f,plane);assert(exact&&Math.hypot(...exact.position.map((v,i)=>v-moved[i]))<.01)
assert.equal(solveVisual(matches.slice(0,8),f,plane),null)
const wrong=matches.map((m,i)=>({...m,pixel:i%3===0?m.pixel.map(x=>x+100):m.pixel}));const robust=solveVisual(wrong,f,plane);assert(robust&&Math.hypot(...robust.position.map((v,i)=>v-moved[i]))<.015)
const run=visualMapper()
let a=run({...image(m),seed:true});console.log('anchor pixels',a);assert.equal(a.kind,'anchored')
let seq=[
 {p:[.06,1.49,.03],q:quaternion(-50,1)},
 {p:[.12,1.52,.05],q:quaternion(-50,2)},
 {p:[.22,1.57,.08],q:quaternion(-51,3)},
 {p:[.31,1.62,.12],q:quaternion(-51,4)},
 {p:[.41,1.64,.15],q:quaternion(-51,4)},
 {p:[.41,1.85,.15],q:quaternion(-51,4)},
 {p:[.41,2.1,.15],q:quaternion(-51,4)},
 {p:[.35,2.3,.15],q:quaternion(-58,10)},
 {p:[.05,1.48,.02],q:quaternion(-50,0)},
]
let localized=0;let last, added=0
for(let i=0;i<seq.length;i++){
 const {p,q}=seq[i],f=frame(p,q,400+i*230),fake={...f,position:[p[0]+1.2,p[1]+1.8,p[2]-.5],base:[p[0]+1.2,p[1]+1.8,p[2]-.5]}
 const r=run(image(fake,p));console.log('image',i,r.kind,r.n??r.features,r.position,r.refs,r.added)
 if(r.kind==='localized'){const err=Math.hypot(...r.position.map((v,j)=>v-p[j]));console.log('pose error m',err);assert(err<.10);localized++;last={r,frame:fake};added+=r.added??0}
}
assert(localized>=4,'must work on actual synthetic pixels, not only precomputed feature matches');assert(added>0,'must learn connected views')
const occluded=run({...image(frame(p,quaternion(),2500)),pixels:new Uint8Array(274*480).fill(127)});assert.equal(occluded.kind,'no-link')
const recovered=run(image(frame(p,quaternion(),2800)));assert.equal(recovered.kind,'localized');assert(Math.hypot(...recovered.position.map((v,i)=>v-p[i]))<.04)
const v=new VisualCorrection();v.reset(1,0);v.observation({kind:'anchored',epoch:1},{epoch:1,time:50},60)
let now=100;let base=[1.1,3.55,-.4],real=[0,1.55,0]
for(let i=0;i<50;i++,now+=80){
 if(i%3===0)v.observation({kind:'localized',position:real,epoch:1,n:30,ratio:.9,median:.6},{epoch:1,time:now,base},now+20)
 v.step(now+20)
}
assert(Math.hypot(...v.shift.map((x,i)=>x+base[i]-real[i]))<.03)
const before=v.shift.slice()
for(let i=0;i<30;i++,now+=80)v.step(now+20)
assert.deepEqual(v.shift,before,'unseen surface holds last agreed correction, not assumed phone height')
assert.equal(v.step(now+20).state,'unverified')
const a0=v.shift.slice();v.observation({kind:'localized',position:[99,99,99],epoch:0},{epoch:0,time:now,base},now+10);assert.deepEqual(v.shift,a0)
console.log('PASS actual synthetic images, connected keyframes, return, 2m vertical and XZ drift correction; genuine movement remains observable, occlusion and stale epoch rejected')
