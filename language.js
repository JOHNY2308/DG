export function pick(langs,pref){
 if(['ru','en'].includes(pref))return pref
 for(const lang of langs){const base=lang.toLowerCase().split('-')[0];if(['ru','en'].includes(base))return base}
 return 'en'
}
const web=typeof document!=='undefined'&&!!document.documentElement?.lang&&typeof MutationObserver==='function'
let pref='auto'
try{pref=localStorage.getItem('dg-language')||'auto'}catch{}
const langs=globalThis.navigator?.languages||[globalThis.navigator?.language||'ru']
export const en=web&&pick(langs,pref)==='en'
let dict={},pattern
export function translate(t){
 if(!en||typeof t!=='string'||!/[а-яё]/i.test(t))return t
 const k=t.trim()
 if(Object.hasOwn(dict,k))return t.replace(k,()=>dict[k])
 if(!pattern)return t
 return t.replace(pattern,s=>dict[s]).replace(/(\d)\s*м(?![а-я])/gi,'$1 m')
}
function translateNode(n){
 if(!n?.parentElement||!/[а-яё]/i.test(n.data)||n.parentElement.closest('script,style,textarea,#results,#choice,#parkHero,#courseTitle,#helloTitle,#sharedList,#localPlayList,#layout,#lang640,#country640,[contenteditable]'))return
 const t=translate(n.data)
 if(t!==n.data)n.data=t
}
function walk(el){
 if(el.nodeType===3)return translateNode(el)
 if(el.nodeType!==1)return
 const iter=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
 while(iter.nextNode())translateNode(iter.currentNode)
 for(const x of el.querySelectorAll('[title],[placeholder],[aria-label]'))for(const k of ['title','placeholder','aria-label']){
  if(x.hasAttribute(k))x.setAttribute(k,translate(x.getAttribute(k)))
 }
}
if(web){
 const select=document.getElementById('lang640')
 if(select){
  select.value=pref
  select.onchange=()=>{try{localStorage.setItem('dg-language',select.value);location.reload()}catch{select.value=pref;alert(en?'Browser storage unavailable':'Хранилище недоступно')}}
 }
 if(en){
  document.documentElement.lang='en'
  import('./english.js?v=641').then(({dictionary})=>{
   dict={...dictionary,'отрезок':'hole','отрезка':'holes','компас':'compass','обновить':'refresh','здесь':'here','обзор':'overview','север':'north','игрок':'player','направление':'direction','метров':'metres','градусов':'degrees','без GPS':'no GPS','Нет связи':'Offline','спутник':'satellite','Перейти':'Go','Подтвердить':'Confirm','Выберите':'Select','Карта парка':'Course map','Загрузка…':'Loading…','Проверить':'Check','ТИ №':'Tee #','Карта':'Map','Назад':'Back','Демо':'Demo','Запуск':'Starting','Завершить раунд':'Finish round'}
   const terms=Object.keys(dict).filter(k=>k.length>1&&/[а-яё]/i.test(k)).sort((a,b)=>b.length-a.length)
   pattern=new RegExp('(?<![а-яёА-ЯЁ])(?:'+terms.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![а-яёА-ЯЁ])','g')
   walk(document.documentElement)
   new MutationObserver(records=>{for(const r of records)if(r.type==='characterData')translateNode(r.target);else for(const el of r.addedNodes)walk(el)}).observe(document.body,{subtree:true,childList:true,characterData:true})
   for(const name of ['alert','confirm','prompt']){
    const fn=window[name].bind(window)
    window[name]=(message,...rest)=>fn(translate(message),...rest)
   }
  }).catch(()=>{document.documentElement.lang='ru'})
 }
}
