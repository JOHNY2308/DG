import {normalize,valid,distance} from './core.js?v=641';
export const PARK_KEY='dg-parks-v1';
export const LAYER_KEY='dg-map-layer';
const ownId=/^(?:custom-[a-zA-Z0-9-]{1,80}|metrix-\d{1,12})$/;
export function parseMetrixId(input){
 const s=String(input??'').trim();if(/^\d{1,12}$/.test(s)&&Number(s)>0)return String(Number(s));
 let u;try{u=new URL(s.includes('://')?s:'https://'+s)}catch{throw Error('Введите ссылку Metrix на лейаут или его ID')}
 if(u.protocol!=='https:'||!['discgolfmetrix.com','www.discgolfmetrix.com'].includes(u.hostname)||u.username||u.password||u.port)throw Error('Нужна ссылка с discgolfmetrix.com');
 const id=u.pathname.match(/^\/course\/(\d{1,12})\/?$/)?.[1];if(!id||!Number(id))throw Error('Нужна ссылка вида discgolfmetrix.com/course/42807');return String(Number(id));
}
export function normalizePark(p){
 if(!p||!ownId.test(p.id)||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.holes)||!p.holes.length||p.holes.length>100)throw Error('Некорректный парк (1–100 отрезков и название)');
 const holes=p.holes.map((h,i)=>{
  if(!h||typeof h!=='object')throw Error('Некорректная отрезок');
  const tee=valid(h.tee)?h.tee.slice():null,basket=valid(h.basket)?h.basket.slice():null;
  const par=Number(h.par);const n=Number(h.length);let length=tee&&basket?Math.round(distance(tee,basket)):0;
  if(Number.isFinite(n)&&n>0&&n<=10000&&h.lengthSource==='official')length=Math.round(n);
  return {...(Number.isFinite(h.teeHeight)&&Math.abs(h.teeHeight)<=300?{teeHeight:h.teeHeight}:{}),...(Number.isFinite(h.basketHeight)&&Math.abs(h.basketHeight)<=300?{basketHeight:h.basketHeight}:{}),number:String(h.number??i+1).slice(0,12),par:Number.isInteger(par)&&par>=2&&par<=10?par:3,tee,basket,length,lengthSource:h.lengthSource==='official'&&n>0&&n<=10000?'official':'gps'};
 });
 return {id:p.id,name:p.name.trim().slice(0,100),holes,metrixId:p.metrixId&&/^\d{1,12}$/.test(String(p.metrixId))?String(p.metrixId):null,updatedAt:Number.isFinite(p.updatedAt)?p.updatedAt:Date.now()};
}
export const complete=p=>!!p?.holes?.length&&p.holes.every(h=>valid(h.tee)&&valid(h.basket)&&distance(h.tee,h.basket)>=1);
export const emptyHole=n=>({number:String(n),par:3,length:0,lengthSource:'gps',tee:null,basket:null});
export const newPark=()=>({id:'custom-'+(globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2)),name:'',holes:[emptyHole(1)],metrixId:null});
export function readParks(storage=localStorage){try{let p=JSON.parse(storage.getItem(PARK_KEY)||'[]');return Array.isArray(p)?p.flatMap(x=>{try{return [normalizePark(x)]}catch{return []}}):[]}catch{return []}}
export function savePark(p,storage=localStorage){p=normalizePark({...p,updatedAt:Date.now()});const a=readParks(storage).filter(x=>x.id!==p.id);a.push(p);storage.setItem(PARK_KEY,JSON.stringify(a));return p}
export function deletePark(id,storage=localStorage){storage.setItem(PARK_KEY,JSON.stringify(readParks(storage).filter(p=>p.id!==id)))}
export function fromMetrix(data,id){
 if(data?.Errors?.length)throw Error(data.Errors.map(String).join('; ').slice(0,170));
 const holes=normalize(data).map((h,i)=>({...h,length:data.baskets?.[i]?.Unit==='ft'?h.length*.3048:h.length,lengthSource:h.length>0?'official':'gps'}));
 if(data.course?.ID&&String(data.course.ID)!==id)throw Error('Metrix вернул другой лейаут');
 const name=String(data.course?.Fullname??data.course?.Name??data.name??('Metrix '+id)).replace(/&rarr;|&#8594;/g,' → ').replace(/&amp;/g,'&');
 return normalizePark({id:'metrix-'+id,name,metrixId:id,holes});
}
export async function fetchMetrix(input,code='',fetcher=fetch){
 const id=parseMetrixId(input);
 // Bundled public snapshots can be imported without a personal code. Explicit code always requests fresh data.
 if(!code.trim()){try{const r=await fetcher('./courses/'+id+'.json',{cache:'no-store'});if(r.ok)return fromMetrix(await r.json(),id)}catch{}
  throw Error('Для нового лейаута нужен интеграционный код Metrix (настройки аккаунта).');
 }
 const u=new URL('https://discgolfmetrix.com/api.php');u.searchParams.set('content','course');u.searchParams.set('id',id);u.searchParams.set('code',code.trim());
 let r;try{r=await fetcher(u.href,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:globalThis.AbortSignal?.timeout?.(20000)})}catch{throw Error('Не удалось соединиться с Metrix. Проверьте интернет и повторите.')}if(!r.ok)throw Error('Metrix: HTTP '+r.status);const data=await r.json();if(globalThis.window?.dispatchEvent&&typeof CustomEvent!=="undefined")window.dispatchEvent(new CustomEvent("dg-inspect",{detail:{data,id}}));return fromMetrix(data,id);
}
export function importParkJSON(value){const p=value?.park??value;return normalizePark(p)}
