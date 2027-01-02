import assert from 'node:assert/strict'
import {catalogRequest,publishable,keyFor} from './shared.js'
const h={tee:[55,37],basket:[55.001,37],par:3,number:'1',length:111,basketHeight:1.5,rawGPS:[99,99],code:'private'}
const park=publishable('42807','Пионеры',[h])
assert.equal(park.id,'metrix-42807');assert.equal(park.holes[0].basketHeight,1.5)
assert.equal(keyFor('public-custom-abc'),'custom-abc')
assert.throws(()=>publishable('42807','x',[{...h,basket:null}]))
globalThis.location={protocol:'https:'}
globalThis.fetch=async (url,options)=>{
 assert.equal(url,'./parks.php')
 if(options.method){
  assert.equal(options.headers['X-DG-Key'],'test')
  assert.ok(!options.body.includes('private')&&!options.body.includes('rawGPS'))
 }else assert.equal(options.headers,undefined)
 return {ok:true,json:async()=>({revision:1,parks:[park],writable:true})}
}
const result=await catalogRequest({revision:0,parks:[park]},'test')
assert.equal(result.parks[0].id,'public-metrix-42807')
assert.equal(keyFor((await catalogRequest()).parks[0].id),'42807')
globalThis.fetch=async()=>({ok:false,json:async()=>({error:'Неверный ключ'})})
await assert.rejects(catalogRequest({revision:1,parks:[park]},'bad'),/Неверный ключ/)
