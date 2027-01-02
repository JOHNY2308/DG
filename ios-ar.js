export const ios=/iPhone|iPad|iPod/i.test(globalThis.navigator?.userAgent||'')||(/Macintosh/.test(globalThis.navigator?.userAgent||'')&&navigator.maxTouchPoints>1)
export function clipURL(href){
 const u=new URL(href)
 u.searchParams.delete('engine')
 u.searchParams.set('needle','1')
 const clip=new URL('https://appclip.needle.tools/ar')
 clip.searchParams.set('url',u.href)
 return clip.href
}
export async function probe(){
 if(!ios)return !!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar')
 for(let i=0;i<30&&!navigator.xr?.requestSession;i++)await new Promise(r=>setTimeout(r,100))
 const xr=navigator.xr
 if(!xr?.requestSession)throw Error('WebXR не появился в этом окне')
 if(!xr.isSessionSupported)return true
 let t
 try{
  const ok=await Promise.race([xr.isSessionSupported('immersive-ar'),new Promise(resolve=>{t=setTimeout(()=>resolve(null),1600)})])
  if(ok===false)throw Error('Устройство не поддерживает immersive-ar')
  return true
 }finally{clearTimeout(t)}
}
export function options(root){
 return {requiredFeatures:ios?[]:['dom-overlay'],optionalFeatures:ios?['hit-test','local-floor','dom-overlay']:['hit-test','local-floor'],domOverlay:{root}}
}
