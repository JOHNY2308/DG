const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),assert=require('node:assert/strict')
let calls=[]
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),params=u.searchParams
 if(u.pathname==='/api.php'){
  const cc=params.get('country_code')
  if(cc){
   calls.push(cc)
   let n={FI:1000,US:50000,DE:10000}[cc]||10
   if(params.has('name'))n=3
   const courses=Array.from({length:n},(_,i)=>({ID:50000+i,Type:2,CountryCode:cc,Name:cc+' Park '+i,City:'Test'}))
   res.end(JSON.stringify({courses}));return
  }
  if(params.get('code')!=='TEST'){res.end('{"Errors":["bad"]}');return}
  const id=params.get('id'),h={Number:1,Length:100,TeeLat:55,TeeLng:37,BasketLat:55.001,BasketLng:37}
  res.end(JSON.stringify({course:{ID:id},baskets:id==='50000'?[h]:id==='50001'?[h,{Number:2}]:[{Number:1,Length:100}]}));return
 }
 let path='.'+(u.pathname==='/'?'/index.html':u.pathname)
 if(!fs.existsSync(path)||!fs.statSync(path).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('content-type',path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':'application/json')
 if(path.endsWith('.js'))return res.end(fs.readFileSync(path,'utf8').replaceAll('https://discgolfmetrix.com/api.php','http://127.0.0.1:8431/api.php'))
 fs.createReadStream(path).pipe(res)
})
server.listen(8431,'127.0.0.1',async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({locale:'en-US',viewport:{width:360,height:720},serviceWorkers:'block',geolocation:{latitude:60.17,longitude:24.94},permissions:['geolocation']})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message)})
 p.setDefaultTimeout(7500)
 const open=async()=>{await p.waitForFunction(()=>typeof document.querySelector('#importOpen').onclick==='function');await p.evaluate(()=>document.querySelector('#importOpen').click())}
 const loaded=async n=>{await p.waitForFunction(n=>document.querySelector('#catalogStatus').innerText.includes('/ '+n+' · Metrix'),n);console.log(await p.innerText('#catalogStatus'),await p.textContent('#stats640'))}
 const checkHome=async text=>{
 await p.waitForFunction(t=>document.querySelector('.homeArrow').innerText===t,text)
 assert.equal(await p.locator('.brand a,.rail a[href="guide.html"]').count(),0)
 for(const width of [320,360,390,430]){
 await p.setViewportSize({width,height:780})
 assert(await p.locator('.homeArrow').evaluate(el=>el.getBoundingClientRect().right<=el.parentElement.getBoundingClientRect().right && !getComputedStyle(el,'::before').content.includes('схемам')))
 }
 await p.setViewportSize({width:360,height:720})
 }
 await p.goto('http://127.0.0.1:8431/')
 await p.waitForFunction(()=>document.querySelector('h1').innerText==='Play a round')
 await checkHome('View layouts →')
 console.log((await p.innerText('body')).slice(0,360))
 await open();await loaded(1000)
 assert.equal(await p.inputValue('#country640'),'FI')
 for(const [cc,n] of [['DE',10000],['US',50000]]){
 await p.selectOption('#country640',cc);await loaded(n)
 assert.equal(await p.locator('#results .course640').count(),30)
 }
 await p.screenshot({path:'/tmp/catalog640.png'})
 await p.fill('#findPark','49999');await p.waitForSelector('#results .course640:only-child')
 assert.match(await p.innerText('#results'),/49999/)
 await p.fill('#findPark','');await p.waitForSelector('#results .course640:nth-child(30)')
 await p.click('#next640');await p.waitForFunction(()=>document.querySelector('#pages640').textContent.startsWith('2 /'))
 await p.click('#prev640');await p.waitForFunction(()=>document.querySelector('#pages640').textContent.startsWith('1 /'))
 await p.selectOption('#sort640','default')
 await p.fill('#metrixCode','TEST')
 for(const [id,state] of [['50000','full'],['50001','part'],['50002','none']]){
 await p.locator('.course640').filter({hasText:'#'+id+' ·'}).locator('button:nth-child(2)').click()
 await p.waitForSelector('small.'+state).catch(async e=>{console.log((await p.innerText('#results')).slice(0,320),await p.innerText('#checkMsg640'));throw e})
 }
 await p.fill('#metrixCode','invalid')
 await p.locator('.course640').filter({hasText:'#50003 ·'}).locator('button:nth-child(2)').click()
 await p.waitForFunction(()=>document.querySelector('#checkMsg640').innerText.includes('stopped'))
 assert.equal(await p.locator('small.none').count(),1)
 await p.selectOption('#filter640','full')
 await p.waitForSelector('.course640:only-child')
 await p.selectOption('#filter640','')
 await p.click('#importClose');await p.reload();await open()
 await p.waitForFunction(()=>document.querySelector('#catalogStatus').innerText.includes('cached'))
 assert.equal(await p.inputValue('#country640'),'US')
 assert.equal(calls.filter(v=>v==='US').length,1)
 await p.click('#importClose')
 await p.selectOption('#lang640','ru')
 await p.waitForFunction(()=>document.querySelector('h1')?.innerText==='Игра в парке')
 await checkHome('К схемам →')
 await p.evaluate(()=>{localStorage.removeItem('dg640-manual');localStorage.removeItem('dg640-last');navigator.geolocation.getCurrentPosition=(ok,fail)=>fail()})
 await p.addInitScript(()=>navigator.geolocation.getCurrentPosition=(ok,fail)=>fail())
 await p.reload();await open()
 await p.waitForFunction(()=>document.querySelector('#geo640').textContent.includes('недоступен'))
 assert.equal(await p.inputValue('#country640'),'RU')
 assert.deepEqual(errors,[]);console.log('PASS')
 }finally{await b.close();server.close()}
})
