import {valid,distance} from './core.js?v=6512';
import {heightOf,validHeight} from './positioning.js?v=6512';
export const PATCH_KEY='dg-coordinate-patches-v1';
export const layoutKey=id=>/^\d+$/.test(String(id))?'metrix-'+id:String(id);
const same=(a,b)=>valid(a)&&valid(b)&&distance(a,b)<.5;
const kinds=['tee','basket'];
const token=(n,k)=>String(n)+'|'+k;
function parse(value){
 if(value?.schema!==1||typeof value.layout!=='string'||!/^metrix-\d{1,12}$|^custom-[a-zA-Z0-9-]{1,80}$/.test(value.layout)||!Array.isArray(value.changes)||value.changes.length>200)throw Error('Это не патч координат DiscGolf AR');
 const seen=new Set(),changes=value.changes.map(c=>{if(!c||!['string','number'].includes(typeof c.number)||!String(c.number).length||String(c.number).length>12||!kinds.includes(c.kind)||!valid(c.from)||!valid(c.to))throw Error('Некорректная точка патча');const key=token(c.number,c.kind);if(seen.has(key))throw Error('Повтор точки в патче');seen.add(key);const z={};if(c.fromHeight!==undefined||c.toHeight!==undefined){if(!validHeight(c.fromHeight)||!validHeight(c.toHeight))throw Error('Некорректная высота патча');z.fromHeight=c.fromHeight;z.toHeight=c.toHeight}return {source:["auto","manual"].includes(c.source)?c.source:"legacy",number:String(c.number),kind:c.kind,from:c.from.slice(),to:c.to.slice(),...z}});
 return {schema:1,layout:value.layout,changes,updatedAt:Number.isFinite(value.updatedAt)?value.updatedAt:Date.now()};
}
export function readPatch(id,storage=localStorage){const layout=layoutKey(id);try{const raw=JSON.parse(storage.getItem(PATCH_KEY)||'{}')[layout];if(raw)return parse(raw)}catch{}return {schema:1,layout,changes:[],updatedAt:Date.now()}}
export function writePatch(patch,storage=localStorage){const p=parse(patch);let all;try{all=JSON.parse(storage.getItem(PATCH_KEY)||'{}');if(!all||typeof all!=='object'||Array.isArray(all))all={}}catch{all={}}all[p.layout]=p;storage.setItem(PATCH_KEY,JSON.stringify(all));return p}
export function applyPatch(holes,patch){
 const by=new Map();for(const h of holes){const n=String(h.number);if(by.has(n))by.set(n,null);else by.set(n,h)}
 const conflicts=[],points=new Map();for(const c of patch.changes){const h=by.get(c.number);if(!h||!same(h[c.kind],c.from)||(c.fromHeight!==undefined&&Math.abs(heightOf(h,c.kind)-c.fromHeight)>.05)){conflicts.push(c);continue}points.set(token(c.number,c.kind),c)}
 const result=holes.map(h=>{const tk=token(h.number,'tee'),bk=token(h.number,'basket'),tee=points.get(tk),basket=points.get(bk);if(!tee&&!basket)return h;const a=tee?.to??h.tee,b=basket?.to??h.basket;if(!valid(a)||!valid(b)||distance(a,b)<1){for(const k of [tk,bk])if(points.has(k)){points.delete(k);conflicts.push(patch.changes.find(c=>token(c.number,c.kind)===k))}return h}return {...h,tee:a.slice(),basket:b.slice(),...(tee?.toHeight!==undefined?{teeHeight:tee.toHeight}:{}),...(basket?.toHeight!==undefined?{basketHeight:basket.toHeight}:{}),...(distance(a,h.tee)>.005||distance(b,h.basket)>.005?{length:Math.round(distance(a,b)),lengthSource:'gps'}:{})}});
 return {holes:result,conflicts,applied:points.size};
}
export function changePoint(patch,base,number,kind,to,toHeight,source="manual"){
 if(!valid(to)||!kinds.includes(kind))throw Error('Неверная координата');
 const matches=base.filter(h=>String(h.number)===String(number));if(matches.length!==1||!valid(matches[0][kind]))throw Error('Исходные координаты недоступны или номер повторяется');
 const from=matches[0][kind],key=token(number,kind),changes=patch.changes.filter(c=>token(c.number,c.kind)!==key);
 const fromHeight=heightOf(matches[0],kind);
 if(toHeight!==undefined&&!validHeight(toHeight))throw Error('Недопустимая высота');
 const old=patch.changes.find(c=>token(c.number,c.kind)===key),z=toHeight??old?.toHeight;
 if(distance(from,to)>.005||(z!==undefined&&Math.abs(fromHeight-z)>.005))changes.push({source,number:String(number),kind,from:from.slice(),to:to.slice(),...(z!==undefined?{fromHeight,toHeight:z}:{})});
 return parse({...patch,changes,updatedAt:Date.now()});
}
export function mergePatch(current,incoming){const p=parse(incoming);if(p.layout!==current.layout)throw Error('Патч относится к другому лейауту');const map=new Map(current.changes.map(c=>[token(c.number,c.kind),c]));for(const c of p.changes)map.set(token(c.number,c.kind),c);return parse({...current,changes:[...map.values()],updatedAt:Date.now()})}
export function importPatch(value,id){const p=parse(value);if(p.layout!==layoutKey(id))throw Error('Этот патч относится к '+p.layout+'. Выберите этот лейаут.');return p}
export function removePoint(patch,number,kind){return parse({...patch,changes:patch.changes.filter(c=>token(c.number,c.kind)!==token(number,kind)),updatedAt:Date.now()})}
