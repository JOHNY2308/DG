import assert from 'node:assert/strict'
import {normalize} from './core.js'
import {encodePark,decodePark} from './guest.js'
import {pattern,detect} from './aruco.js'
import QR from './qr.js'
import fs from 'node:fs'
import {surfaceLayer} from './surface.js'
const holes=normalize(JSON.parse(fs.readFileSync('courses/42807.json')))
for(const [id,p] of [[1,0],[18,17],[101,[55.711,37.55]]]){
 const raw=encodePark('Пионеры',holes,p,id,'42807')
 const park=decodePark(raw)
 assert.equal(park.key,'42807');assert.equal(park.id,id)
 assert.deepEqual(park.origin,id===101?p:park.holes[p].basket)
 const code=new QR(-1,1);code.addData('https://ar.discgolf.me/marker.html#entry='+raw);code.make()
 assert.ok(code.modules.length>20)
 const data=new Uint8ClampedArray(180*180*4).fill(255)
 pattern(id).forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='0')for(let k=0;k<20;k++){const a=4*((20+y*20+k)*180+20+x*20);data.fill(0,a,a+80)}}))
 assert.equal(detect({width:180,height:180,data}).id,id)
}
class G{setAttribute(){}setDrawRange(_,n){this.count=n}setXYZ(){}}
class O{constructor(g){this.geom=g}}
const list=[],mesh=surfaceLayer({BufferGeometry:G,BufferAttribute:G,Points:O,LineSegments:O,LineBasicMaterial:O,PointsMaterial:O},{add:x=>list.push(x)})
for(const [x,y,z] of [[0,0,0],[.2,0,.1],[.3,1,.1],[2,0,0]])mesh.hit({x,y,z})
assert.equal(list[0].geom.count,4);assert.equal(list[1].geom.count,2);mesh.clear();assert.equal(list[1].geom.count,0)
console.log('Signs & mesh OK')
const dom={},el=id=>dom[id]??={style:{},hidden:false,replaceChildren(){this.value=null;this.items=[]},add(o){(this.items??=[]).push(o);if(this.value==null)this.value=o.value},getContext(){return {fillRect(){},fillText(){},drawImage(){}}},toDataURL(){return 'data:image/png;base64,test'}}
globalThis.document={getElementById:el,createElement:()=>el(Math.random()),querySelector:()=>el('video')}
globalThis.window={}
for(const [k,v] of Object.entries({size:'15',height:'130',tilt:'0',az:'',pinName:'',pinNumber:'201'}))el(k).defaultValue=v
globalThis.Option=class{constructor(t,v){this.value=v}}
globalThis.localStorage={getItem(){return null},setItem(){}}
globalThis.location=new URL('https://example.org/DG/marker.html#make='+encodePark('Пионеры',holes,0,1,'42807'))
await import('./sign.js?mock1')
assert.equal(el('usePose').checked,true);el('az').value='90';el('az').onchange();assert.ok(el('save').href,el('status').textContent);assert.equal(decodePark(new URL(el('try').href).hash.slice(7)).mount[2],270)
el('where').value='6';el('where').onchange();el('az').value='90';el('az').onchange()
assert.match(el('info').textContent,/№7/)
globalThis.location=new URL(el('try').href)
await import('./sign.js?mock2')
assert.match(el('help').textContent,/№7/)
const url=new URL(el('fallback').href)
assert.equal(url.pathname,'/DG/index.html')
assert.equal(decodePark(url.hash.slice(6)).label,'Корзина №7')
console.log('Generator and scan landing OK')
delete globalThis.localStorage
const mount=[.15,1.3,125,0]
const named=encodePark('Городской парк',holes,[55.711,37.55],201,'custom-park',mount,'Северный вход')
const guest=decodePark(named)
assert.equal(guest.label,'Северный вход');assert.deepEqual(guest.mount,mount)
assert.deepEqual(guest.origin,[55.711,37.55])
assert.equal(guest.key,'custom-park')
const full=new QR(-1,1);full.addData('https://ar.discgolf.me/marker.html#entry='+named);full.make()
assert.ok(full.moduleCount>20)
console.log('Portable QR, no local data OK')
globalThis.fetch=async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('courses/42807.json'))})
el('schemePicker').value='42807';await el('schemePicker').onchange()
assert.ok(el('fallback').hidden);assert.match(el('park').textContent,/Pro Tour/)
el('schemePicker').value='initial';await el('schemePicker').onchange()
assert.equal(el('fallback').hidden,false);assert.match(el('park').textContent,/№7/)

globalThis.location=new URL('https://example.org/DG/marker.html#make='+named)
await import('./sign.js?makerSwitch')
assert.equal(el('schemeRow').hidden,false)
el('where').value='6';el('usePose').checked=true;el('pinName').value='Северный вход'
for(const [id,key] of [['42807','42807'],['initial','custom-park']]){
 el('schemePicker').value=id;await el('schemePicker').onchange()
 assert.equal(el('where').items.length,37)
 assert.equal(el('usePose').checked,true);el('az').value='257';el('az').onchange()
 assert.equal(el('pinName').value,'')
 const signed=decodePark(new URL(el('try').href).hash.slice(7))
 assert.equal(signed.key,key);assert.equal(signed.id,1)
}
console.log('Generator park switching OK')
const before=el('try').href
globalThis.Image=class{style={}}
Object.assign(el('map'),{clientWidth:320,clientHeight:290,append(){},scrollIntoView(){}})
document.createElementNS=()=>({style:{},setAttribute(){},append(){}})
let notify,stopped=false
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:{watchPosition(f){notify=f;return 12},clearWatch(id){stopped=id===12}}}})
el('orient').onclick()
el('refGPS').onclick()
notify({coords:{latitude:holes[0].basket[0],longitude:holes[0].basket[1],accuracy:4}})
assert.match(el('refStatus').textContent,/±4 м.*≈ 0 м/)
assert.equal(el('try').href,before);assert.equal(el('az').value,'257')
el('refGPS').onclick();assert.ok(stopped)
