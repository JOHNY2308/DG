import {valid,distance} from './core.js?v=6512'
// Compact snapshot, no account, credentials, GPS history or calibration data.
export function encodePark(name,holes,point,id=42,key="42807",mount=null,placeName=""){
 if(!holes.length||holes.length>100)throw Error('Выберите готовую схему')
 const data=[name.slice(0,100),point,id,holes.map(h=>[String(h.number),h.par,h.length,...h.tee.map(n=>Math.round(n*1e6)),...h.basket.map(n=>Math.round(n*1e6)),h.teeHeight,h.basketHeight])]
 const origin=data[3][0].slice(3,5)
 data.push(origin,key,mount,placeName)
 data[3].forEach((r,i)=>{
  for(let j=3;j<=6;j++)r[j]-=origin[(j-3)%2]
  if(r[0]===String(i+1))r[0]=''
  while(r.length>7&&r.at(-1)==null)r.pop()
 })
 const bytes=new TextEncoder().encode(JSON.stringify(data))
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decodePark(raw){
 if(!raw||raw.length>24000)throw Error('Ссылка повреждена')
 const [name,point,id,rows,origin,key,mount,placeName]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))))
 const ok=b=>{if(!b)throw Error('Проверьте схему парка')}
 ok(typeof name==='string'&&name.length<=100&&Number.isInteger(id)&&id>=0&&id<1024&&Array.isArray(rows)&&rows.length&&rows.length<=100)
 const holes=rows.map(([number,par,length,a,b,c,d,th,bh],i)=>{
  if(!number)number=String(i+1)
  a+=origin[0];b+=origin[1];c+=origin[0];d+=origin[1]
  const tee=[a/1e6,b/1e6],basket=[c/1e6,d/1e6]
  ok(typeof number==='string'&&/^[\p{L}\d ._-]{1,16}$/u.test(number)&&[a,b,c,d].every(Number.isInteger)&&valid(tee)&&valid(basket)&&distance(tee,basket)>=1&&Number.isFinite(+par)&&+par>0&&+par<=30)
  const h={number,par:+par,length:Number.isFinite(+length)&&+length>0?Math.round(+length):Math.round(distance(tee,basket)),tee,basket}
  if(Number.isFinite(th)&&Math.abs(th)<=300)h.teeHeight=th
  if(Number.isFinite(bh)&&Math.abs(bh)<=300)h.basketHeight=bh
  return h
 })
 const h=Number.isInteger(point)?holes[point]:null
 ok(h||valid(point))
 ok(typeof key==="string"&&/^[a-zA-Z0-9-]{1,100}$/.test(key));return {name,key,mount,id,point,holes,origin:h?h.basket:point,label:h?'Корзина №'+h.number:(typeof placeName==='string'&&placeName.trim().slice(0,60)||'Отметка на карте'),height:h?.basketHeight??(id>=101&&id<=200?holes[id-101]?.teeHeight:undefined)}
}
