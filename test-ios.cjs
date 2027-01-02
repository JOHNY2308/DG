const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']})
 try{
 for(const kind of ['delayed','android','safari','missing']){
 const p=await b.newPage({locale:'ru-RU',userAgent:kind==='android'?'Android':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',viewport:{width:375,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'})
 p.setDefaultTimeout(12000);p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.log(kind,m.text().slice(0,120))})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route(/^https:.*$/,r=>r.abort())
 await p.addInitScript(kind=>{
 Object.defineProperty(navigator,'xr',{configurable:true,value:undefined})
 if(['delayed','android'].includes(kind))setTimeout(()=>Object.defineProperty(navigator,'xr',{value:{isSessionSupported:async()=>true,requestSession:async(type,opt)=>{window.requested=[type,opt.requiredFeatures];throw Error('test refusal')}}}),kind==='delayed'?500:0)
 },kind)
 p.on('requestfailed',r=>{if(r.url().includes('.js'))console.log('FAIL',r.url())});await p.goto('http://127.0.0.1:8393/'+(['delayed','missing'].includes(kind)?'?needle=1':''))
 assert.equal(await p.locator('#wallMode').isVisible(),false)
 if(kind==='android'||kind==='delayed')await p.waitForFunction(()=>typeof document.querySelector('#xrNav').onclick==='function',null,{polling:100,timeout:6500}).catch(async e=>{console.log(await p.evaluate(()=>[!!navigator.xr,document.querySelector('#engineLabel').textContent,document.querySelector('#xrStatus').textContent,performance.getEntriesByType('resource').filter(r=>r.name.includes('three')).map(r=>r.name)]),kind,errors,await p.innerText('#xrStatus'));throw e})
 await p.waitForFunction(()=>typeof document.querySelector('#choosePlayPark').onclick==='function',null,{polling:100,timeout:6500}).catch(async e=>{console.log(await p.evaluate(()=>[!!navigator.xr,document.querySelector('#engineLabel').textContent,document.querySelector('#xrStatus').textContent,performance.getEntriesByType('resource').filter(r=>r.name.includes('three')).map(r=>r.name)]),kind,errors,await p.innerText('#xrStatus'));throw e})
 await p.click('#choosePlayPark')
 await p.locator('#community').getByText(/Palace of Pioneers.*42807/).last().click()
 if(kind==='safari')await p.evaluate(()=>document.querySelector('#openNeedle').addEventListener('click',e=>{e.preventDefault();window.sent=e.target.href}))
 await p.click('#playScan')
 await p.waitForSelector('#walk:visible')
 assert.equal(await p.evaluate(()=>window.sent),undefined)
 await p.click('#walk')
 if(kind==='safari'){
 const u=new URL(await p.evaluate(()=>window.sent))
 assert.equal(u.host,'appclip.needle.tools')
 const url=new URL(u.searchParams.get('url'))
 assert.equal(url.searchParams.get('needle'),'1')
 assert(url.hash.startsWith('#park='))
 const clip=await b.newPage({locale:'ru-RU',userAgent:'iPhone',serviceWorkers:'block'});await clip.addInitScript(()=>Object.defineProperty(navigator,'xr',{value:undefined}))
 await clip.route(/^https:.*$/,r=>r.abort())
 await clip.goto(url.href)
 await clip.waitForSelector('#resumeLite:visible',{timeout:8500});assert.equal(await clip.isVisible('#walk'),false)
 assert.match(await clip.innerText('#helloTitle'),/Palace of Pioneers/)
 await clip.close()
 await p.click('#stayLite')
 }
 if(kind!=='android'){
 if(kind!=='safari'){await p.waitForSelector('#resumeLite:visible');assert.equal(await p.innerText('#resumeLite'),'Перейти в Lite+');assert.equal(await p.isVisible('#iosNotice'),false);await p.click('#resumeLite')}
 await p.waitForSelector('#iosNotice:visible')
 console.log(kind,await p.innerText('#iosNotice'))
 assert((await p.innerText('body')).includes('Lite+'))
 }
 if(['delayed','android'].includes(kind))assert.deepEqual(await p.evaluate(()=>window.requested),['immersive-ar',kind==='android'?['dom-overlay']:[]])
 assert.deepEqual(errors,[]);console.log('PASS',kind)
 await p.close()}
 }finally{await b.close()}
})()
