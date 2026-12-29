import assert from 'node:assert/strict';import {fit,transform,point,calibrate} from './park-calibration.js?v=453';import {changePoint,applyPatch} from './field-patches.js?v=453';import {distance} from './core.js?v=453';
const o=[55.7,37.5],base=[{number:1,tee:o,basket:point(o,100,0)},{number:2,tee:point(o,0,100),basket:point(o,100,100)}],t={angle:12,east:8,north:-4,scale:1.03};let p={schema:1,layout:'metrix-1',changes:[]};for(const [h,k] of [[base[0],'tee'],[base[0],'basket'],[base[1],'tee']])p=changePoint(p,base,h.number,k,transform(o,h[k],t),2);const f=fit(p.changes,o,true);assert.ok(Math.abs(f.angle-12)<.001);assert.ok(f.rms<.001);const q=calibrate(base,p,f,{terrain:true,controls:p.changes});assert.deepEqual(q.changes.slice(0,3),p.changes);const h=applyPatch(base,q).holes[1];assert.ok(distance(h.basket,transform(o,base[1].basket,t))<.001);assert.equal(h.basketHeight,2);assert.throws(()=>fit(p.changes.slice(0,2),o));console.log('Calibration fit, locked points, terrain, patch persistence geometry OK');

import {importPatch} from './field-patches.js';
const saved=importPatch(JSON.parse(JSON.stringify(q)),1);
assert.equal(saved.changes.at(-1).source,'auto');
assert.throws(()=>fit(saved.changes.slice(1),o));
const repeat=calibrate(base,saved,{...t,east:15});
assert.ok(distance(applyPatch(base,repeat).holes[1].basket,transform(o,base[1].basket,{...t,east:15}))<.001);
