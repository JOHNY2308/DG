import {normalizePark,complete} from './park-store.js?v=6512'
export const originalId=id=>id.replace(/^public-/,'')
export const keyFor=id=>originalId(id).replace(/^metrix-/,'')
export function publishable(id,name,holes){
 const safeId=/^\d+$/.test(id)?'metrix-'+id:originalId(id)
 const park=normalizePark({id:safeId,name,holes:holes.map(h=>({...h,lengthSource:'official'}))})
 if(!complete(park))throw Error('Заполните все ТИ и корзины')
 return {id:park.id,name:park.name,holes:park.holes}
}
export async function catalogRequest(change=null,secret=''){
 const params={cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)}
 if(change){
  if(location.protocol!=='https:'&&location.hostname!=='localhost')throw Error('Откройте сайт через HTTPS')
  if(!secret.trim())throw Error('Введите ключ организатора')
  Object.assign(params,{method:'POST',headers:{'Content-Type':'application/json','X-DG-Key':secret.trim()},body:JSON.stringify(change)})
 }
 const r=await fetch('./parks.php',params)
 const data=await r.json().catch(()=>null)
 if(!r.ok||!Array.isArray(data?.parks)||!Number.isInteger(data.revision))throw Error(data?.error||'Каталог недоступен. Проверьте PHP на сервере.')
 const parks=data.parks.map(p=>{
  const clean=normalizePark(p)
  if(!complete(clean))throw Error('Общий каталог содержит неполную схему')
  return {...clean,id:'public-'+clean.id}
 })
 return {parks,revision:data.revision,writable:data.writable}
}
