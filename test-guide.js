import {pinch} from './pinch.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {normalize,distance} from './core.js'
import vm from 'node:vm'
const script=readFileSync('guide.html','utf8').split('<script type="module">')[1].split('</script>')[0].trim().split('\n').filter(line=>!line.startsWith('import ')).join('\n')
for(let i=0;i<=18;i++){
 const els={},get=k=>els[k]??={clientWidth:360,clientHeight:410,getContext:()=>new Proxy({},{get:()=>()=>{}}),add(){}}
 vm.runInNewContext(script,{pinch,normalize,distance,URLSearchParams,location:{search:'?basket='+i},history:{replaceState(){}},document:{getElementById:get,querySelector:get},Option:class{},Image:class{},ResizeObserver:class{observe(){}}})
 assert.equal(get('select').value,i%18)
 for(const k of ['all','plus','minus','fit','next','prev','forward'])get(k).onclick()
 assert.equal(get('select').value,(i+1)%18)
}
console.log('19 guide entries and navigation OK')
