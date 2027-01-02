import {readFileSync as read,readdirSync as ls,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const fixture=read('test-ui.js','utf8').split('\n').filter(l=>!l.startsWith('for(const id of [' )).join('\n').split('if(process.env.GUEST)')[0].replace('els.playScan.hidden=true','if(els.playScan)els.playScan.hidden=true').replace("els.start.value='0'","if(els.start)els.start.value='0'")
for(const v of ls('history').filter(v=>/^\d/.test(v))){
 const cwd='history/'+v
 const s=read(cwd+'/index.html','utf8')
 for(const [,p] of s.matchAll(/<option value="([^"]+index.html)"/g))assert.ok(existsSync(cwd+'/'+p))
 const run=fixture+`
 globalThis.location={pathname:'/history/${v}/index.html',hash:'',search:''}
 Object.assign(window,{localStorage,sessionStorage})
 await import('../store.js')
 globalThis.historyStore=window.historyStore
 assert.equal(typeof (await import('./xr.js')).initXR,'function')
 await import('./app.js')
 await new Promise(r=>setTimeout(r,90))
 assert.equal(typeof els.go.onclick,'function')
 process.exit(0)`
 try{execFileSync(process.execPath,['--input-type=module','-e',run],{cwd,stdio:'pipe',timeout:4000})}catch(e){console.error(v,String(e.stderr).split('\n').map(l=>l.slice(0,120)).slice(0,7));process.exitCode=1}
}
