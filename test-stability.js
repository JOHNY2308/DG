import assert from 'node:assert/strict';
import {WorldAnchor,motionCheck} from './world-anchor.js';
import {Telemetry} from './telemetry.js';
const w=new WorldAnchor();w.bind([55.71,37.54],{x:0,z:0},0);const target=[55.7101,37.54], fixed=w.project(target);for(let i=0;i<100;i++)assert.deepEqual(w.project(target),fixed);assert.ok(Math.abs(Math.hypot(...fixed)-Math.hypot(fixed[0],fixed[1]+5)-5)<.01);assert.equal(motionCheck([0,0],{x:50,z:0},.016).ok,false);assert.equal(motionCheck([0,0],{x:.03,z:0},.016).ok,true);const t=new Telemetry();t.add(0,{event:'start'});t.add(10,{});t.add(20,{event:'jump'},true);t.mark(21);assert.equal(t.export().rows.length,2);assert.deepEqual(t.export().marks,[21]);console.log('Fixed target, five-meter walk, jump rejection and telemetry OK');
