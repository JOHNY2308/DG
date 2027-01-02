// One game, not a laboratory launch. Restart-only engine controls are separated
// from reversible live controls. Never change a saved park or manual height.
const KEY='dg-wall8-game-experiments-v2', MODE='dg-wall8-game-v1'
const $=id=>globalThis.document?.getElementById?.(id)
const read=(k)=>{try{return globalThis.localStorage?.getItem(k)}catch{return null}}
const write=(k,v)=>globalThis.localStorage.setItem(k,v)
const one=(v,allowed,def)=>allowed.includes(v)?v:def
const bool=(v,def=false)=>typeof v==='boolean'?v:def
const modes=['classic','fusion'],locks=['off','fixed','rolling','consensus'],scales=['responsive','absolute'],verticals=['auto','off','floor','xyz','image'],filters=['off','still','euro']
export const defaults={mode:'classic',scale:'responsive',heightCm:150,lock:'fixed',vertical:'auto',filter:'off',median:true,gyroLog:true,gyroYaw:false,floor:'confirm',twoLevels:false}
export function normalizeGameSettings(input={}){
 const mode=one(input.mode,modes,defaults.mode),scale=one(input.scale,scales,defaults.scale),lock=one(input.lock,locks,defaults.lock)
 let vertical=one(input.vertical,verticals,defaults.vertical)
 // Do not run two independent translations or two yaw controllers at once.
 if(vertical==='xyz'&&lock==='off')vertical='off'
 if(vertical==='image'&&mode==='fusion')vertical='auto'
 const floor=one(input.floor,['confirm','native'],defaults.floor)
 return {mode,scale,heightCm:Number.isFinite(+input.heightCm)?Math.min(200,Math.max(70,Math.round(+input.heightCm/5)*5)):150,lock,vertical,
  filter:one(input.filter,filters,defaults.filter),median:bool(input.median,defaults.median),gyroLog:bool(input.gyroLog,defaults.gyroLog),gyroYaw:bool(input.gyroYaw)&&mode==='classic'&&floor==='confirm'&&vertical!=='image',
  floor,twoLevels:bool(input.twoLevels)&&scale==='responsive'&&floor==='confirm'}
}
export const effectiveVertical=s=>s.vertical==='auto'?(s.mode==='fusion'?'floor':'off'):s.vertical
export function loadGameSettings(){
 let saved=null;try{saved=JSON.parse(read(KEY)||'null')}catch{}
 if(saved&&typeof saved==='object')return normalizeGameSettings({...saved,mode:one(read(MODE),modes,saved.mode)})
 // Migrate old switches without touching any park/height values.
 const oldRoll=read('dg-xr8-rolling'),oldLock=read('dg-xr8-lock')
 const fallbackLock=oldRoll==='1'||oldRoll==null&&$('rollingLock')?.checked?'rolling':oldLock==='0'||oldLock==null&&$('sceneLock')?.checked===false?'off':'fixed'
 return normalizeGameSettings({...defaults,mode:one(read(MODE),modes,'classic'),scale:one($('scaleType')?.value,scales,'responsive'),heightCm:Number($('heightCm')?.value)||150,lock:fallbackLock,median:false,gyroLog:false})
}
export function saveGameSettings(input){
 const s=normalizeGameSettings(input);write(KEY,JSON.stringify(s));write(MODE,s.mode)
 // Keep legacy controls coherent rather than creating opposing settings.
 write('dg-xr8-rolling',s.lock==='rolling'?'1':'0');write('dg-xr8-lock',s.lock==='off'?'0':'1')
 syncLegacy(s)
 return s
}
const liveKeys=['filter','median','gyroLog'],restartKeys=['mode','scale','heightCm','lock','vertical','gyroYaw','floor','twoLevels']
export function settingsDiff(a,b){return {live:liveKeys.filter(k=>a[k]!==b[k]),restart:restartKeys.filter(k=>a[k]!==b[k])}}
export function gameIds(s){
 const ids=[]
 if(s.scale==='absolute')ids.push(1)
 if(s.twoLevels)ids.push(2)
 if(s.lock==='rolling')ids.push(3)
 if(s.lock==='fixed')ids.push(5)
 if(s.lock==='consensus')ids.push(6)
 if(s.floor==='confirm')ids.push(7)
 if(s.gyroLog||s.gyroYaw)ids.push(8)
 if(s.median)ids.push(10)
 if(s.filter==='still')ids.push(15)
 if(s.filter==='euro')ids.push(17)
 if(s.floor==='native')ids.push(21)
 return ids.sort((a,b)=>a-b)
}
const names={classic:'Classic',fusion:'Visual Fusion',responsive:'Responsive',absolute:'Absolute',off:'выкл.',fixed:'фикс.',rolling:'rolling',consensus:'RANSAC',floor:'пол',xyz:'XYZ',image:'изображение',still:'покой',euro:'One Euro',confirm:'замер',native:'Y=0'}
export const describeGame=s=>[names[s.mode],names[s.scale], 'опоры '+names[s.lock], 'Y '+names[effectiveVertical(s)], 'фильтр '+names[s.filter], 'пол '+names[s.floor],s.median?'медиана вкл.':'медиана выкл.',s.gyroYaw?'гиро-поворот':s.gyroLog?'гиро-журнал':'гиро выкл.',...(s.twoLevels?['2 высоты']:[])].join(' · ')
let current=null,freshFloor=false
export function bindGameSession(binding){current=binding;return ()=>{if(current===binding)current=null}}
export function requestFreshFloor(){freshFloor=true;try{globalThis.sessionStorage?.setItem('dg-wall8-game-fresh-floor','1')}catch{}}
export function consumeFreshFloor(){let value=freshFloor;freshFloor=false;try{value=value||globalThis.sessionStorage?.getItem('dg-wall8-game-fresh-floor')==='1';globalThis.sessionStorage?.removeItem('dg-wall8-game-fresh-floor')}catch{}return value}
// This is the same command invoked by the in-game dialog, also callable by a
// developer regression test. It is not a separate gameplay route.
export function applyGameSelection(input,{nextOnly=false}={}){
 const active=current,next=saveGameSettings(input)
 if(!active)return {kind:'saved',next}
 const diff=settingsDiff(active.settings(),next)
 if(nextOnly){if(diff.restart.length)requestFreshFloor();return {kind:'saved-next',next}}
 if(diff.restart.length){requestFreshFloor();active.restart(next);return {kind:'restart',next}}
 if(diff.live.length){active.applyLive(next);return {kind:'live',next}}
 return {kind:'unchanged',next}
}
function syncLegacy(s){
 if($('game65'))$('game65').value=s.mode
 if($('scaleType'))$('scaleType').value=s.scale
 if($('heightCm'))$('heightCm').value=s.heightCm
 if($('heightText'))$('heightText').textContent=s.heightCm+' см'
 if($('sceneLock')){$('sceneLock').checked=s.lock==='fixed'||s.lock==='consensus';$('sceneLock').disabled=s.lock==='rolling'}
 if($('rollingLock'))$('rollingLock').checked=s.lock==='rolling'
}
export function mountGameExperiments(){
 const dialog=$('gameExperiments');if(!dialog?.showModal)return
 let draft=null,entry='home'
 const text=(id,t)=>{$(id).textContent=t}
 const fields={geMode:'mode',geScale:'scale',geHeight:'heightCm',geLock:'lock',geVertical:'vertical',geFilter:'filter',geMedian:'median',geGyroLog:'gyroLog',geGyroYaw:'gyroYaw',geFloor:'floor',geTwoLevels:'twoLevels'}
 function render(message=''){
  for(const [id,k] of Object.entries(fields)){
   const el=$(id);if(el.type==='checkbox')el.checked=draft[k];else el.value=draft[k]
  }
  $('geHeight').disabled=draft.scale==='absolute'
  $('geTwoLevels').disabled=draft.scale!=='responsive'||draft.floor!=='confirm'
  $('geGyroYaw').disabled=draft.mode!=='classic'||draft.floor!=='confirm'||draft.vertical==='image'
  $('geVertical').querySelector('[value="xyz"]').disabled=draft.lock==='off'
  $('geVertical').querySelector('[value="image"]').disabled=draft.mode==='fusion'
  text('geHeightValue',draft.heightCm+' см')
  text('geActive',current?'Сейчас: '+describeGame(current.settings()):'Настройки следующего запуска.')
  text('gePreview','Выбрано: '+describeGame(draft)+(draft.floor==='native'&&(effectiveVertical(draft)==='floor'||effectiveVertical(draft)==='image'||draft.mode==='fusion')?' · коррекция по полу/изображению и Fusion требуют подтверждения пола':'') )
  const diff=current?settingsDiff(current.settings(),draft):{live:[],restart:[]}
  text('geHint',message||(!current?'Все настройки применяются при запуске обычной игры.':diff.restart.length?'Нужен новый запуск камеры. Раунд и поправки сохраняются. После «Продолжить AR Pro» подтвердите пол, если выбрали замер.':diff.live.length?'Эти изменения можно применить в текущей AR-сессии.':'Активные настройки совпадают.'))
  $('geApply').textContent=current&&diff.restart.length?'Сохранить и перезапустить AR':'Сохранить и применить'
  $('geSaveNext').hidden=!current||!diff.restart.length
  $('geStride').hidden=!current
  $('geRebind').hidden=!current
 }
 for(const [id,k] of Object.entries(fields)){
  const el=$(id);if(!el)continue
  const change=()=>{
   const value=el.type==='checkbox'?el.checked:k==='heightCm'?Number(el.value):el.value
   draft=normalizeGameSettings({...draft,[k]:value})
   render()
  }
  el.onchange=change;if(k==='heightCm')el.oninput=change
 }
 function open(where){
  entry=where;draft=loadGameSettings()
  if($('panel')?.open)$('panel').close()
  render();dialog.showModal();dialog.scrollTop=0
 }
 const done=()=>{dialog.close();if(entry==='round'&&$('panel')&&!$('panel').open)$('panel').showModal()}
 $('geClose').onclick=done
 dialog.oncancel=e=>{e.preventDefault();done()}
 $('gePresetPlain').onclick=()=>{draft=normalizeGameSettings({...draft,mode:'classic',lock:'off',vertical:'off',filter:'off',median:false,gyroLog:false,gyroYaw:false,floor:'confirm',twoLevels:false});render('Чистый XR8. Без дополнительной коррекции; обычный замер пола остаётся.')}
 $('geReset').onclick=()=>{draft=normalizeGameSettings({...defaults,median:false,gyroLog:false});render('Сброшены только параметры трекинга (ручные высоты и парк не меняются).')}
 $('geApply').onclick=()=>{
  try{
   const result=applyGameSelection(draft)
   if(result.kind==='restart'){dialog.close();return}
   render('Сохранено. '+(current?'Активно в текущей игре.':'Применится при запуске.'));done()
  }catch(e){text('geHint','Не удалось сохранить: '+e.message)}
 }
 $('geSaveNext').onclick=()=>{
  try{applyGameSelection(draft,{nextOnly:true});render('Сохранено на следующий запуск. Текущая сессия продолжает работать со старыми параметрами.')}catch(e){text('geHint','Не удалось сохранить: '+e.message)}
 }
 $('geStride').onclick=()=>{dialog.close();$('strideOpen')?.click()}
 $('geRebind').onclick=()=>{dialog.close();$('xrReset')?.click()}
 $('gameExperimentsHome').onclick=()=>open('home')
 $('gameExperimentsRound').onclick=()=>open('round')
 $('gameExperimentsPaused').onclick=()=>open('paused')
 // Existing controls still change the same settings; no hidden second state.
 for(const [id,k] of [['game65','mode'],['scaleType','scale'],['heightCm','heightCm'],['sceneLock','lock'],['rollingLock','lock']]){
  const el=$(id);if(!el)continue
  el.addEventListener('change',()=>{
   const value=k==='heightCm'?Number(el.value):k==='lock'?($('rollingLock')?.checked?'rolling':$('sceneLock')?.checked?'fixed':'off'):el.value
   try{saveGameSettings({...loadGameSettings(),[k]:value})}catch{}
  })
 }
 // Called after the legacy app initialized its fields.
 syncLegacy(loadGameSettings())
}
