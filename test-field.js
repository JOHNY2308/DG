import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalize,distance,bearing} from './core.js';
import {destinationPoint} from './placement.js';
import {readPatch,writePatch,changePoint,applyPatch,importPatch,layoutKey,removePoint,mergePatch} from './field-patches.js';
import {liteCamera,xrCamera,project,ray,moveByScreen,aimAtScreen,groundDrag,twistAngle,hitTarget} from './field-geometry.js';
import {crop,matchTemplate} from './basket-vision.js';
const orig=normalize(JSON.parse(readFileSync('courses/42807.json','utf8'))),base=structuredClone(orig),h=base[0],o=h.tee,r=distance(o,h.basket),az=bearing(o,h.basket);
const storage=new Map(),mock={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
const p=readPatch('42807',mock);assert.equal(p.layout,'metrix-42807');assert.equal(layoutKey('metrix-42807'),p.layout);
const cam=liteCamera(az,0,400,800);const start=project(cam,o,h.basket,1.15);assert.ok(Math.abs(start.x-200)<1e-5);const to=moveByScreen(cam,o,h.basket,start,{x:start.x+50,y:start.y});
assert.ok(Math.abs(distance(o,to)-r)<.01);assert.ok(distance(to,h.basket)>5);assert.ok(bearing(o,to)!==az);assert.equal(p.changes.length,0);
const free=moveByScreen(cam,o,h.basket,start,{x:start.x,y:start.y-80},{rangeLock:false});assert.ok(distance(o,free)>r);
const patch=changePoint(p,base,h.number,'basket',to);assert.equal(patch.changes.length,1);assert.deepEqual(base,orig);writePatch(patch,mock);
assert.deepEqual(readPatch('metrix-42807',mock).changes,patch.changes);const result=applyPatch(base,patch);assert.equal(result.applied,1);assert.deepEqual(result.holes[0].basket,to);assert.deepEqual(result.holes[0].tee,h.tee);assert.equal(result.holes[0].length,Math.round(distance(o,to)));
const changed=structuredClone(base);changed[0].basket=destinationPoint(h.basket,90,4);const conflict=applyPatch(changed,patch);assert.equal(conflict.applied,0);assert.equal(conflict.conflicts.length,1);assert.deepEqual(conflict.holes[0].basket,changed[0].basket);
assert.throws(()=>importPatch(patch,'40885'),/другому|относится/);assert.throws(()=>importPatch({...patch,changes:[{...patch.changes[0],to:[NaN,0]}]},'42807'));
assert.deepEqual(importPatch(JSON.parse(JSON.stringify(patch)),'42807').changes,patch.changes);assert.deepEqual(mergePatch(p,patch).changes,patch.changes);assert.equal(removePoint(patch,h.number,'basket').changes.length,0);
const bad=changePoint(p,base,h.number,'basket',h.tee);assert.equal(applyPatch(base,bad).applied,0);
const proj=[1.4,0,0,0,0,1.8,0,0,.03,.02,-1,-1,0,0,-.2,0];
const pose={views:[{projectionMatrix:proj,transform:{orientation:{x:0,y:0,z:0,w:1},position:{x:0,y:1.55,z:0}}}]};
const xr=xrCamera(pose,0,0,400,800);const target=destinationPoint(o,25,100),screen=project(xr,o,target,1.15);assert.ok(Math.abs(ray(xr,screen.x,screen.y).az-25)<1e-6);
const aim=aimAtScreen(xr,o,target,xr.cx,xr.cy);assert.ok(Math.min(bearing(o,aim),360-bearing(o,aim))<1e-6);assert.ok(Math.abs(distance(o,aim)-100)<.01);
const off=xrCamera(pose,35,0,400,800),v=project(off,o,destinationPoint(o,325,100),0);assert.ok(Math.abs(v.x-off.cx)<1e-4);
const image={width:64,height:64,pixels:new Float32Array(4096)};let seed=9;for(let i=0;i<image.pixels.length;i++){seed=(seed*1664525+1013904223)>>>0;image.pixels[i]=seed>>>24}
const template=crop(image,24,16,12,16),match=matchTemplate(image,template);assert.ok(match);assert.equal(match.x,24);assert.equal(match.y,16);assert.ok(match.score>.99);
const uniform={width:12,height:16,pixels:new Float32Array(192).fill(100)};assert.equal(matchTemplate(image,uniform),null);
console.log('Field: angular drag preserves distance, unlocked range, XR projection inverse, no source mutation, patch merge/import, conflict skip, invalid coordinate guard, local template match OK');

for(const range of [5,100,6000]){const p=destinationPoint(o,0,range),camera=liteCamera(0,0,400,800);const x=groundDrag(camera,o,p,{x:0,y:0},{x:40,y:-40});assert.ok(Math.abs(distance(p,x)-Math.sqrt(2))<.01);const fine=groundDrag(camera,o,p,{x:0,y:0},{x:40,y:0},{fine:true});assert.ok(Math.abs(distance(p,fine)-.25)<.01);const huge=groundDrag(camera,o,p,{x:0,y:0},{x:5000,y:5000});assert.ok(distance(p,huge)<8.01)}
assert.equal(twistAngle({dx:10,dy:0},{dx:0,dy:10}),90);assert.equal(hitTarget([{kind:'tee',base:{x:10,y:100},top:{x:10,y:10}}],12,20).kind,'tee');assert.equal(hitTarget([],0,0),null);console.log('Ground drag: 5 m, 100 m, 6 km targets move by same meter scale, fine 25 cm, max 8 m/gesture, twist, pillar hit OK');

const elevated=changePoint(p,base,h.number,'basket',h.basket,1.2);assert.equal(elevated.changes.length,1);assert.equal(elevated.changes[0].fromHeight,0);assert.equal(elevated.changes[0].toHeight,1.2);const eh=applyPatch(base,elevated);assert.equal(eh.holes[0].basketHeight,1.2);assert.deepEqual(eh.holes[0].basket,h.basket);assert.equal(eh.holes[0].length,h.length);assert.equal(importPatch(JSON.parse(JSON.stringify(elevated)),'42807').changes[0].toHeight,1.2);assert.equal(applyPatch(base,removePoint(elevated,h.number,'basket')).holes[0].basketHeight,undefined);
const movedHeight=changePoint(elevated,base,h.number,'basket',to);assert.equal(movedHeight.changes[0].toHeight,1.2);assert.equal(applyPatch(base,movedHeight).holes[0].basketHeight,1.2);assert.throws(()=>changePoint(p,base,h.number,'basket',to,Infinity));assert.equal(applyPatch([{...h,basketHeight:2},...base.slice(1)],elevated).conflicts.length,1);
console.log('Elevation patch backwards compatible: independent z, preserve when XY edited, import/export, removal, conflict check OK');
