import {walkCheck,quiet,restFilter,atFrame} from './motion6.js'
import assert from 'node:assert/strict'
const run=walkCheck()
let t=0,r
function feed(x,z,n){for(let i=0;i<n&&!r?.done;i++)r=run({x,y:1.5,z},t+=100)}
feed(0,0,12);feed(.5,.4,1);feed(1,.7,1);feed(2,0,12);feed(1,1,1);feed(.03,.04,12)
assert.equal(r.done,true);assert.equal(r.closure,.05);assert.equal(r.out,2)
assert.equal(atFrame([{t:1,heading:359,pitch:1,roll:0},{t:3,heading:1,pitch:3,roll:0}],2).heading,0)
const filter=restFilter(),pose=x=>({x,y:1,z:0})
filter(pose(0),0,true);filter(pose(.002),150,true);assert.equal(filter(pose(.005),300,true).x,0)
assert.equal(filter(pose(.04),350,true).x,.04)
assert(!quiet(null,1));assert(!quiet({time:0,accel:[0,0,0],gyro:[0,0,0]},300))
console.log('motion OK')
