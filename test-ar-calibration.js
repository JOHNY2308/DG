import assert from 'node:assert/strict';
import {teeVisibility,shiftProjection,projectionShift} from './ar-calibration.js';
import {xrCamera,project,ray} from './field-geometry.js';
assert.equal(teeVisibility(5,0),1);assert.equal(teeVisibility(3.5,0),.5);assert.equal(teeVisibility(2,0),0);assert.equal(teeVisibility(20,0,true),0);assert.equal(teeVisibility(20,1),0);
const m=[1.4,0,0,0,0,1.8,0,0,0,.03,-1,-1,0,0,-.2,0], c={projectionMatrix:{elements:m.slice()}};const restore=shiftProjection(c,5);assert.ok(c.projectionMatrix.elements[9]<m[9]);restore();assert.deepEqual(c.projectionMatrix.elements,m);
const pose={views:[{projectionMatrix:m,transform:{orientation:{x:0,y:0,z:0,w:1},position:{x:0,y:1.5,z:0}}}]};const a=xrCamera(pose,0,0,400,800),b=xrCamera(pose,0,0,400,800,5);assert.ok(b.cy<a.cy);assert.ok(Math.abs(a.cy-b.cy-projectionShift(a.fy,5))<1e-8);assert.ok(ray(b,200,400).up<ray(a,200,400).up);console.log('Smart tee fade, projection correction, restoration and inverse ray OK');
