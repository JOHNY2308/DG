// Local spatial demo. WebXR owns the camera; no getUserMedia in this mode.
export async function initXR(){
 const button=document.getElementById('xrStart'), status=document.getElementById('xrStatus');
 let supported=false;try{supported=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar')}catch{}
 status.textContent=supported?'AR Pro доступен · пространственное демо':'AR Pro недоступен в этом браузере. Попробуйте Chrome и Google Play Services for AR.';button.disabled=!supported;
 button.onclick=async()=>{button.disabled=true;let session,renderer,source,overlay;
 try{
 overlay=document.createElement('div');overlay.id='xrHud';overlay.innerHTML='<p id="xrHint">Наведите камеру на пол и медленно двигайте телефоном</p><div><button id="xrPlace" disabled>Поставить ти</button><button id="xrReset">Сброс</button><button id="xrExit">Выход</button></div>';document.body.append(overlay);
 session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','local-floor','dom-overlay'],domOverlay:{root:overlay}});
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera();renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.setSize(innerWidth,innerHeight);renderer.domElement.style.cssText='position:fixed;inset:0;pointer-events:none';document.body.append(renderer.domElement);await renderer.xr.setSession(session);
 const ref=renderer.xr.getReferenceSpace(),viewer=await session.requestReferenceSpace('viewer');source=await session.requestHitTestSource({space:viewer});
 const reticle=new T.Mesh(new T.RingGeometry(.12,.15,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xcaff58,side:T.DoubleSide}));reticle.matrixAutoUpdate=false;reticle.visible=false;scene.add(reticle);
 const tee=new T.Group();tee.visible=false;scene.add(tee);const mat=new T.MeshBasicMaterial({color:0xcaff58,transparent:true,opacity:.23,side:T.DoubleSide,depthWrite:false});const pad=new T.Mesh(new T.PlaneGeometry(1.5,3).rotateX(-Math.PI/2),mat);pad.position.y=.015;tee.add(pad);const border=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(1.5,3).rotateX(-Math.PI/2)),new T.LineBasicMaterial({color:0xcaff58}));border.position.y=.025;tee.add(border);
 const cv=document.createElement('canvas');cv.width=512;cv.height=1024;const g=cv.getContext('2d');g.fillStyle='#d8ff80';g.textAlign='center';g.font='bold 180px sans-serif';g.fillText('01',256,480);g.font='bold 60px sans-serif';g.fillText('PAR 3 · 87 м',256,590);const tex=new T.CanvasTexture(cv);const label=new T.Mesh(new T.PlaneGeometry(1.5,3).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));label.position.y=.03;tee.add(label);
 for(let i=0;i<5;i++){const beam=new T.Mesh(new T.CylinderGeometry(.13+i*.08,.13+i*.08,8,32,1,true),new T.MeshBasicMaterial({color:0xcaff58,transparent:true,opacity:.10-i*.015,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));beam.position.set(0,4,-1.35);tee.add(beam)}
 const hint=overlay.querySelector('#xrHint'),place=overlay.querySelector('#xrPlace');let hit=null,placed=false;
 function put(){if(!hit||placed)return;tee.position.setFromMatrixPosition(hit);const dir=new T.Vector3();renderer.xr.getCamera().getWorldDirection(dir);tee.rotation.y=Math.atan2(-dir.x,-dir.z);tee.visible=true;placed=true;reticle.visible=false;place.disabled=true;hint.textContent='Ти 01 · PAR 3 · 87 м · обойдите площадку'}
 place.onclick=put;overlay.querySelector('#xrReset').onclick=()=>{placed=false;tee.visible=false;hit=null;place.disabled=true};overlay.querySelector('#xrExit').onclick=()=>session.end();
 renderer.setAnimationLoop((time,frame)=>{if(frame&&!placed){const result=frame.getHitTestResults(source)[0],pose=result?.getPose(ref);hit=null;if(pose){const m=new T.Matrix4().fromArray(pose.transform.matrix);const up=new T.Vector3().setFromMatrixColumn(m,1);const y=m.elements[13];if(up.y>.85&&Math.abs(y)<.35){hit=m;reticle.matrix.copy(m);reticle.visible=true;place.disabled=false;hint.textContent='Пол найден · поставьте ти'}}if(!hit){reticle.visible=false;place.disabled=true;hint.textContent='Ищем горизонтальную поверхность пола'}}renderer.render(scene,camera)});
 session.addEventListener('end',()=>{source?.cancel();renderer.setAnimationLoop(null);renderer.dispose();renderer.domElement.remove();overlay.remove();button.disabled=false},{once:true});
 }catch(e){try{await session?.end()}catch{}renderer?.dispose();renderer?.domElement.remove();overlay?.remove();status.textContent='AR Pro: '+e.message;button.disabled=false;}
 };
}
