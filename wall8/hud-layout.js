// Allocate independent space to the upper controls and lower navigation.
const nav=document.getElementById('nav')
const tools=document.getElementById('xrTools')
const footer=nav?.querySelector('footer')
const field=document.getElementById('fieldPanel')
if(nav&&tools&&footer&&typeof ResizeObserver==='function'){
 let queued=false
 const update=()=>{
  queued=false
  const root=nav.getBoundingClientRect()
  if(!root.height)return
  const t=tools.getBoundingClientRect(),f=footer.getBoundingClientRect()
  const fieldRect=field?.getBoundingClientRect()
  const exclusive=!!nav.querySelector('#compareBox:not([hidden]),#strideBox:not([hidden]),#surveyFinish:not([hidden])')
  const bottom=exclusive?root.bottom-10:fieldRect?.height&&getComputedStyle(field).display!=='none'?fieldRect.top-8:f.height?f.top-8:root.bottom-10
  nav.style.setProperty('--tools-room',Math.max(0,Math.floor(bottom-t.top))+'px')
  tools.classList.toggle('hud-scroll',tools.scrollHeight>tools.clientHeight+1)
  nav.style.setProperty('--edge-y',Math.max(110,Math.min(root.height*.45,bottom-root.top-46))+'px')
 }
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update)}}
 const ro=new ResizeObserver(schedule)
 for(const el of [nav,tools,footer,field].filter(Boolean))ro.observe(el)
 globalThis.addEventListener('resize',schedule)
 globalThis.visualViewport?.addEventListener('resize',schedule)
 schedule()
}
