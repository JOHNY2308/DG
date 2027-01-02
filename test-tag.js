import {estimate,steady,transfer} from './tag-pose.js'
import assert from 'node:assert/strict'
for(const az of [0,90,180,270]){
 const p=estimate([[190,190],[290,190],[290,290],[190,290]],480,480,[.2,1.3,az,0],90)
 assert.ok(Math.abs(p.range-.48)<.00001&&Math.abs(p.camera-1.3)<1e-6&&p.err<1e-5)
 assert.ok(Math.abs(p.heading-((az+180)%360))<1e-5)
 assert.ok(steady(Array(6).fill(p)))
}
const p=estimate([[200,220],[300,220],[300,320],[200,320]],480,480,[.2,1.3,0,0],90)
assert.ok(Math.abs(p.camera-1.36)<1e-6&&Math.abs(p.east-.02)<1e-6)
assert.equal(transfer({heading:180,sensor:{time:Date.now(),angle:359}},{time:Date.now(),angle:2}),183)
assert.equal(transfer(p,null),null)
const angle=.25
const oblique=[[-.1,-.1],[.1,-.1],[.1,.1],[-.1,.1]].map(([x,y])=>[240+240*x*Math.cos(angle)/(.5-x*Math.sin(angle)),240+240*y/(.5-x*Math.sin(angle))])
const t=estimate(oblique,480,480,[.2,1.3,0,0],90)
assert.ok(t.east<0&&t.err<1e-6&&Math.abs(t.heading-(180-angle*180/Math.PI))<.001)
for(const camera of [0,90,180,257,359]){
 const mount=[.2,1.3,(camera+180)%360,0];
 const p=estimate([[190,190],[290,190],[290,290],[190,290]],480,480,mount,90);
 assert.ok(Math.abs(p.heading-camera)<1e-5);
}
console.log('Camera heading convention OK')
