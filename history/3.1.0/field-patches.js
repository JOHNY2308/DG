import {valid,distance} from './core.js?v=310';
export const PATCH_KEY='dg-coordinate-patches-v1';
export const layoutKey=id=>/^\d+$/.test(String(id))?'metrix-'+id:String(id);
const same=(a,b)=>valid(a)&&valid(b)&&distance(a,b)<.5;
const kinds=['tee','basket'];
const token=(n,k)=>String(n)+'|'+k;
function parse(value){
 if(value?.schema!==1||typeof value.layout!=='string'||!/^metrix-\d{1,12}$|^custom-[a-zA-Z0-9-]{1,80}$/.test(value.layout)||!Array.isArray(value.changes)||value.changes.length>200)throw Error('Это не патч координат DiscGolf AR');
 const seen=new Set(),changes=value.changes.map(c=>{if(!c||!['string','number'].includes(typeof c.number)||!String(c.number).length||String(c.number).length>12||!kinds.includes(c.kind)||!valid(c.from)||!valid(c.to))throw Error('Некорректная точка патча');const key=token(c.number,c.kind);if(seen.has(key))throw Error('Повтор точки в патче');seen.add(key);return {number:String(c.number),kind:c.kind,from:c.from.slice(),to:c.to.slice()}});
 return {schema:1,layout:value.layout,changes,updatedAt:Number.isFinite(value.updatedAt)?value.updatedAt:Date.now()};
}
export function readPatch(id,storage=globalThis.historyStore.localStorage){const layout=layoutKey(id);try{const raw=JSON.parse(storage.getItem(PATCH_KEY)||'{}')[layout];if(raw)return parse(raw)}catch{}return {schema:1,layout,changes:[],updatedAt:Date.now()}}
export function writePatch(patch,storage=globalThis.historyStore.localStorage){const p=parse(patch);let all;try{all=JSON.parse(storage.getItem(PATCH_KEY)||'{}');if(!all||typeof all!=='object'||Array.isArray(all))all={}}catch{all={}}all[p.layout]=p;storage.setItem(PATCH_KEY,JSON.stringify(all));return p}
export function applyPatch(holes,patch){
 const by=new Map();for(const h of holes){const n=String(h.number);if(by.has(n))by.set(n,null);else by.set(n,h)}
 const conflicts=[],points=new Map();for(const c of patch.changes){const h=by.get(c.number);if(!h||!same(h[c.kind],c.from)){conflicts.push(c);continue}points.set(token(c.number,c.kind),c.to)}
 const result=holes.map(h=>{const tk=token(h.number,'tee'),bk=token(h.number,'basket'),tee=points.get(tk),basket=points.get(bk);if(!tee&&!basket)return h;const a=tee??h.tee,b=basket??h.basket;if(!valid(a)||!valid(b)||distance(a,b)<1){for(const k of [tk,bk])if(points.has(k)){points.delete(k);conflicts.push(patch.changes.find(c=>token(c.number,c.kind)===k))}return h}return {...h,tee:a.slice(),basket:b.slice(),length:Math.round(distance(a,b)),lengthSource:'gps'}});
 return {holes:result,conflicts,applied:points.size};
}
export function changePoint(patch,base,number,kind,to){
 if(!valid(to)||!kinds.includes(kind))throw Error('Неверная координата');
 const matches=base.filter(h=>String(h.number)===String(number));if(matches.length!==1||!valid(matches[0][kind]))throw Error('Исходные координаты недоступны или номер повторяется');
 const from=matches[0][kind],key=token(number,kind),changes=patch.changes.filter(c=>token(c.number,c.kind)!==key);
 if(!same(from,to))changes.push({number:String(number),kind,from:from.slice(),to:to.slice()});
 return parse({...patch,changes,updatedAt:Date.now()});
}
export function mergePatch(current,incoming){const p=parse(incoming);if(p.layout!==current.layout)throw Error('Патч относится к другому лейауту');const map=new Map(current.changes.map(c=>[token(c.number,c.kind),c]));for(const c of p.changes)map.set(token(c.number,c.kind),c);return parse({...current,changes:[...map.values()],updatedAt:Date.now()})}
export function importPatch(value,id){const p=parse(value);if(p.layout!==layoutKey(id))throw Error('Этот патч относится к '+p.layout+'. Выберите этот лейаут.');return p}
export function removePoint(patch,number,kind){return parse({...patch,changes:patch.changes.filter(c=>token(c.number,c.kind)!==token(number,kind)),updatedAt:Date.now()})}
