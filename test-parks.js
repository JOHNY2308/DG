import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newPark,emptyHole,normalizePark,complete,savePark,readParks,deletePark,parseMetrixId,fetchMetrix,fromMetrix,importParkJSON} from './park-store.js';
import {merc,unmerc,viewport,tileURL} from './map-layer.js';
const source=JSON.parse(readFileSync('courses/42807.json','utf8'));
const p=fromMetrix(source,'42807');assert.equal(p.holes.length,18);assert.ok(complete(p));assert.equal(p.holes.reduce((n,h)=>n+h.length,0),1861);assert.equal(p.holes.reduce((n,h)=>n+h.par,0),58);
for(const i of ['42807','https://discgolfmetrix.com/course/42807?abc=1','discgolfmetrix.com/course/42807/'])assert.equal(parseMetrixId(i),'42807');
for(const i of ['https://evil.com/course/42807','http://discgolfmetrix.com/course/42807','https://discgolfmetrix.com/42807','0','https://evil.com@discgolfmetrix.com/course/42807'])assert.throws(()=>parseMetrixId(i));
let u;const imported=await fetchMetrix('40885','test-only',async url=>{u=new URL(url);return{ok:true,json:async()=>({...source,course:{...source.course,ID:'40885'}})}});assert.equal(u.searchParams.get('id'),'40885');assert.equal(u.searchParams.get('code'),'test-only');assert.equal(imported.id,'metrix-40885');assert.ok(!JSON.stringify(imported).includes('test-only'));
await assert.rejects(fetchMetrix('40885','',async()=>({ok:false})),/код/);
await assert.rejects(fetchMetrix('40885','x',async()=>({ok:true,json:async()=>({Errors:['invalid code']})})),/invalid code/);
const bundled=await fetchMetrix('42807','',async url=>({ok:url==='./courses/42807.json',json:async()=>source}));assert.equal(bundled.id,'metrix-42807');
const missing=fromMetrix({course:{ID:'40885'},baskets:[{Number:'1',Par:3,TeeLat:'55',TeeLng:'37',BasketLat:null,BasketLng:null}]},'40885');assert.ok(!complete(missing));assert.equal(missing.holes[0].basket,null);
let draft=newPark();draft.name='Test park';draft.holes[0].tee=[55.7,37.55];draft.holes[0].basket=[55.701,37.55];draft.holes.push(emptyHole(2));assert.ok(!complete(draft));let normalized=normalizePark(draft);assert.ok(normalized.holes[0].length>=111);draft.holes[1].tee=[55.7,37.56];draft.holes[1].basket=[55.7,37.562];assert.ok(complete(draft));assert.ok(!complete({...draft,holes:[{tee:[55,37],basket:[55,37]}]}));
const m=new Map,s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};const saved=savePark(draft,s);assert.equal(readParks(s).length,1);savePark({...draft,name:'Edited'},s);assert.equal(readParks(s)[0].name,'Edited');assert.deepEqual(importParkJSON({park:saved}),saved);deletePark(draft.id,s);assert.equal(readParks(s).length,0);
for(const point of [[55.704,37.55],[0,0],[-45,-179.8]]){const result=unmerc(merc(point,18),18);assert.ok(Math.abs(result[0]-point[0])<1e-8&&Math.abs(result[1]-point[1])<1e-8);const v=viewport(point,17,350,240);const result2=v.point(...v.project(point));assert.ok(Math.abs(result2[1]-point[1])<1e-8)}
assert.match(tileURL('street',17,-1,50),/\/17\/131071\/50.png$/);assert.match(tileURL('satellite',17,12,50),/\/17\/50\/12$/);
console.log('Parks: Metrix link/key, snapshot, API error, missing coords, local persistence, export, geodesic distance, map projection and satellite tiles OK');
