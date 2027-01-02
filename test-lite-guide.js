import assert from 'node:assert/strict'
import {liteCamera,liteGuide} from './field-geometry.js'
import {destinationPoint} from './placement.js'
const origin=[55.71,37.54],bounds={left:70,right:320,top:200,bottom:570}
const c=liteCamera(0,0,390,844)
const target=(az,m)=>destinationPoint(origin,az,m)
const guide=(az,m,height=0,cam=c)=>liteGuide(cam,origin,target(az,m),height,bounds,0,'tee')
assert.equal(guide(0,197).type,'point')
assert.equal(guide(0,153,1).type,'point')
assert.equal(guide(0,10000).type,'point')
assert.equal(guide(90,197).arrow,'→')
assert.equal(guide(270,197).arrow,'←')
assert.equal(guide(180,197).type,'edge')
assert.equal(guide(0,0).type,'near')
assert.equal(guide(0,1).arrow,'↓')
assert.equal(guide(0,100,0,liteCamera(0,60,390,844)).arrow,'↓')
assert.equal(guide(0,100,0,liteCamera(0,-60,390,844)).arrow,'↑')
console.log('Lite: far tee/basket, 10km bearing only, behind, near, vertical offscreen indicators OK')
