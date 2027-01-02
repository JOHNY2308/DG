import assert from 'node:assert/strict'
import {checkpointFromLink,correction} from './route-scan.js'
import {encodePark} from './guest.js'
const h={tee:[55,37],basket:[55.001,37],number:1,par:3,length:111}
const data=encodePark('Тест',[h],[55.0005,37],201,'42807',[.15,1.3,0,0],'Дерево')
const link='https://ar.discgolf.me/marker.html#entry='+data
assert.throws(()=>checkpointFromLink(link,'123'),/Другая схема/)
const tag=checkpointFromLink(link,'42807')
assert.equal(tag.label,'Дерево')
const r=correction(tag,{north:1,east:0},h.tee,h.basket)
assert.ok(r.before>110&&r.after>54&&r.after<55&&r.shift>56)
console.log('Route marker OK')
