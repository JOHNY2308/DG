import {loadGameSettings,gameIds} from './game-experiments.js?v=6512'
const key='dg-wall8-game-v1'
export function gameProfile(demo=false){
 const settings=loadGameSettings()
 // Selected mode now applies to demo and to an ordinary round.
 return {active:false,ids:gameIds(settings),mode:settings.mode,settings}
}
export function gameMenu(){
 const select=document.getElementById('game65')
 if(!select)return
 select.value=gameProfile().mode
 select.onchange=()=>{
  try{localStorage.setItem(key,select.value)}
  catch{select.value=gameProfile().mode;alert('Не удалось сохранить режим игры')}
 }
}
export let activeLab=null
export function setLab(p){activeLab=p?.active?p:null}
