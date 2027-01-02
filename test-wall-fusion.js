import assert from 'node:assert/strict'
import {headingFrame,gate} from './wall8/fusion.js'
import {gameProfile} from './wall8/game-profile.js'
assert.equal(gameProfile().active,false);assert.deepEqual(gameProfile().ids,[5,7])
assert.equal(gameProfile().mode,'classic')
const a={time:100,travel:0,applied:0,yaw:0,imu:true,predict:0,epoch:1,pitch:0}
const p={...a,time:6100,travel:352,yaw:-8,predict:8}
const m={id:1,kind:'match',reference:a,n:70,ratio:.85,cells:9,center:.005,scale:1,rotation:.05,median:.4,second:0,distance:.1}
const verify=(m,p)=>{const run=gate();return [0,700,1400].map(t=>run(m,{...p,time:p.time+t}))}
assert.deepEqual(verify(m,p).map(v=>v.reason),['checking','checking','verified'])
for(const change of [{imu:false},{epoch:2},{predict:1},{travel:0},{yaw:120,predict:-120}])assert.notEqual(verify(m,{...p,...change})[2].reason,'verified')
for(const change of [{second:65},{center:.04},{distance:1},{cells:NaN}])assert.notEqual(verify({...m,...change},p)[2].reason,'verified')
const h=headingFrame(),pos={x:3,y:1,z:2}
h.update(pos,0);h.set(90)
for(let i=1;i<=100;i++)h.update(pos,i*50)
assert.deepEqual(h.point(pos),pos)
h.update({...pos,x:4},5100)
assert.deepEqual(h.point({...pos,x:4}),{...pos,z:3})
