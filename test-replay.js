import assert from 'node:assert/strict'
import {replay,screenY} from './replay.js'
const row={position:[55,37],offset:90,camera:{x:0,y:1,z:0},gps:{point:[55,37],accuracy:4},rendered:{basket:{x:0,y:0,z:-10}},projection:[[1,0,0,0,0,2,0,0,0,0]],quaternion:{x:0,y:0,z:0,w:1}}
assert.equal(screenY(row),60)
assert.ok(screenY({...row,verticalCalibration:3})<60)
const a=replay({marks:[80],rows:[{...row,time:0},{...row,time:100,camera:{x:1,y:1,z:0},gps:{point:[55,37.01],accuracy:100}},{time:200,event:'pose-lost'},{time:300,event:'pose-lost'},{...row,time:400}]})
assert.equal(a.frames[1].xr[1],1)
assert.deepEqual(a.frames[1].filtered,[0,0])
assert.ok(a.events.some(e=>e.label==='★ Баг'&&e.i===1))
assert.equal(a.events.filter(e=>e.label==='pose-lost').length,1)
assert.equal(a.frames.at(-1).xr[1],0)
assert.throws(()=>replay({rows:[]}))
assert.equal(replay({rows:[{time:0}]}).frames[0].screen,null)
const stub=()=>({style:{},clientWidth:360,children:[],add(a){this.append(a)},append(a){this.children.push(a)},replaceChildren(...args){this.children=args},getContext(){return new Proxy({},{get:()=>()=>{}})},querySelector:()=>stub()})
const ids={},main=stub()
globalThis.document={getElementById:id=>ids[id]??=stub(),createElement:stub,querySelector:()=>main,querySelectorAll:()=>main.children}
globalThis.window={};globalThis.Option=class{constructor(text,value){this.text=text;this.value=value}}
await import('./lab.js')
ids.mode.value='g';ids.example.onclick()
assert.equal(main.children.length,6)
assert.equal(ids.seek.max,300)
ids.events.onchange({target:{value:'135'}})
assert.equal(ids.seek.value,135)
ids.window.onclick();ids.mode.value='filtered';ids.mode.onchange()
ids.fwd.onclick();assert.equal(ids.seek.value,185)
ids.back.onclick();assert.equal(ids.seek.value,135)
const act=replay({rows:[{...row,time:0},{action:'Контрольная точка',time:55},{...row,time:100,position:[55.001,37]}]})
assert.equal(act.frames[1].actions[0].action,'Контрольная точка')
assert.ok(act.events.some(e=>e.label.startsWith('Сдвиг позиции')))
