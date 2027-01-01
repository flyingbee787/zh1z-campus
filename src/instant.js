// Adapted from NCDWLQ, zh1z-campus PR #4.
import * as T from 'three';
import {instantFilm} from './instant-film.js';
import {bindStick} from './mobile.js';

const el=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
const moves=['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ'];

// 4 mm side margins, 6 mm above the image and 18 mm below.
function paper(image){
 const mm=image.width/46,canvas=document.createElement('canvas');
 canvas.width=54*mm;canvas.height=86*mm;
 const ctx=canvas.getContext('2d');
 const sheet=ctx.createImageData(canvas.width,canvas.height);
 for(let y=0;y<canvas.height;y++){
   for(let x=0;x<canvas.width;x++){
     if(y>=6*mm&&y<68*mm&&x===4*mm)x=50*mm;
     const i=(y*canvas.width+x)*4;
     const tone=249-4*y/canvas.height-2*x/canvas.width+(Math.random()-.5)*6;
     sheet.data[i]=tone+1;sheet.data[i+1]=tone;sheet.data[i+2]=tone-5;sheet.data[i+3]=255
   }
 }
 ctx.putImageData(sheet,0,0);
 ctx.putImageData(image,4*mm,6*mm);
 ctx.strokeStyle='rgba(55,42,25,.16)';
 ctx.strokeRect(4*mm,6*mm,image.width,image.height);
 return canvas
}

export function instantCamera(renderer,scene,{prepare,redraw,scheduleView}){
 const dialog=el('instant'),surface=el('instantSurface'),frame=el('instantFrame');
 const card=el('printCard'),stage=el('printStage'),print=el('printPhoto');
 const shutter=el('miniShoot'),status=el('instantStatus');
 const download=el('instantDownload'),save=el('instantSave');
 const preview=el('instantPreview'),previewImage=el('instantImage'),view=el('instantView');
 const previewPaper=el('previewPaper');
 let photoURL,mobile,session=0,skip;
 const display=el('miniDisplay'),options=el('miniRight'),settings=el('miniSettings');
 function showOptions(open){
   options.hidden=!open;
   display.setAttribute('aria-expanded',open)
 }
 display.onclick=()=>showOptions(options.hidden);
 dialog.addEventListener('pointerdown',e=>{
   if(!options.hidden&&!settings.contains(e.target))showOptions(false)
 },true);
 dialog.addEventListener('focusin',e=>{
   if(!options.hidden&&!settings.contains(e.target))showOptions(false)
 });
 const showSelf=el('miniSelf'),showOthers=el('miniOthers'),showIds=el('miniIds');
 function updateVisibility(){
   showIds.closest('label').hidden=!showOthers.checked;
   scheduleView()
 }
 options.onchange=updateVisibility;
 el('skipPrint').onclick=el('skipPreview').onclick=previewImage.onclick=()=>skip?.();
 function showPreview(){
   if(!photoURL||preview.open)return;
   stop();
   preview.showModal()
 }
 view.onclick=showPreview;
 preview.oncancel=()=>{if(shutter.disabled)dismiss()};
 const camera=new T.PerspectiveCamera(50,46/62,.045,4500);
 camera.filmGauge=62;camera.setFocalLength(60);
 camera.rotation.order='YXZ';
 const keys=new Set(),captured=new Set(),pointers=new Map(),delta=new T.Vector3();
 const stick=el('instantStick'),axis={x:0,z:0,power:0};
 const centerStick=bindStick(stick,axis,startMoving);
 const altitude=el('instantAltitude');
 let liftFinger=null,lift=0,liftMoved=false;
 function resetTouch(){
   centerStick();pointers.clear();liftFinger=null;lift=0
 }
 for(const button of altitude.children){
   const direction=button.id==='miniUp'?1:-1;
   button.onpointerdown=e=>{
     if(e.button!==0||liftFinger!==null)return;
     e.preventDefault();
     button.setPointerCapture(e.pointerId);
     liftFinger=e.pointerId;lift=direction;liftMoved=false;startMoving()
   };
   button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
     if(e.pointerId!==liftFinger)return;
     if(e.type==='pointerup'&&!liftMoved)nudge();
     liftFinger=null;lift=0
   };
   // Also support a quick tap between frames or an assistive click.
   button.onclick=e=>{if(!e.detail)nudge()};
   function nudge(){
     camera.position.y+=direction*(near?.025:.15);redraw()
   }
 }
 let film,near=false,shoot=false;
 let last,animation,shot=0;
 function layout(){
   // The stick and the fingers on the viewfinder use screen coordinates.
   resetTouch();
   const width=innerWidth,height=innerHeight;
   const camW=Math.min(width-16,clamp(height*.48,210,456));
   const top=camW*116/460;
   dialog.style.setProperty('--bot-rail',clamp(height*.1,58,78)+'px');
   const bottom=height-el('miniBottom').getBoundingClientRect().top;
   const stickBox=stick.getBoundingClientRect(),liftBox=altitude.getBoundingClientRect();
   const start=top+(height>470?30:9);
   let end=height-bottom-7;
   // Keep both movement controls clear of the viewfinder.
   const sideMargin=stickBox.width?Math.max(stickBox.right,width-liftBox.left):0;
   const sideWidth=width-2*(sideMargin+8);
   const aboveControls=Math.min(stickBox.top-8,liftBox.top-20);
   const stacked=stickBox.width>0&&sideWidth<Math.max(1,aboveControls-start)*46/62;
   if(stacked)end=aboveControls;
   dialog.classList.toggle('stacked',stacked);
   const w=Math.min(stacked?width-16:sideWidth,Math.max(1,end-start)*46/62),h=w*62/46;
   const center=(start+end)/2;
   Object.assign(frame.style,{left:(width-w)/2+'px',top:center-h/2+'px',width:w+'px',height:h+'px'});
   const paperW=camW*284/460,paperH=paperW*86/54,slot=top*88.5/116;
   const side=(width-w)/2;
   // Keep the download fallback below the print, clear of the shutter.
   const sidePrint=!stacked&&side>=210;
   const printArea=height-bottom-slot-(sidePrint?56:0);
   const scale=clamp(Math.min((printArea-18)/paperH,side>105?(side-24)/paperW:.42),.1,1);
   const restX=side>105?(width+w)/4:(width-paperW*scale)/2-12;
   const restY=side>105?clamp(center-slot-paperH*scale/2,8,printArea-paperH*scale-8):start-slot+6;
   const saveY=slot+restY+paperH*scale+12;
   dialog.classList.toggle('sidePrint',sidePrint);
   for(const [name,value] of Object.entries({
     'cam-w':camW,'top-rail':top,'center-y':center,spot:w*.18,
     'paper-w':paperW,'paper-h':paperH,'rest-x':restX,'rest-y':restY,'save-y':saveY
   }))dialog.style.setProperty('--'+name,value+'px');
   dialog.style.setProperty('--rest-scale',scale);
   dialog.style.setProperty('--paper-pad',[6,4,18,4].map(n=>paperW*n/54+'px').join(' '))
 }
 function zone(value){
   near=value;
   el('zoneFar').setAttribute('aria-pressed',!near);
   el('zoneNear').setAttribute('aria-pressed',near);
   dialog.classList.toggle('closeup',near);
   scheduleView()
 }
 function open(){
   if(dialog.open)return;
   const player=prepare();
   if(!player)return;
   camera.position.copy(player.camera.position);
   camera.quaternion.copy(player.camera.quaternion);
   if(!player.root.visible){
     camera.position.set(0,0,3.6).applyQuaternion(camera.quaternion).add(player.root.position);
     camera.position.y+=.93
   }
   session++;
   // Touch controls are installed after the camera is constructed. Include
   // iPads requesting a desktop site even when a trackpad is attached.
   mobile=document.body.classList.contains('touchMode')||
     (navigator.maxTouchPoints>1&&(/Macintosh/i.test(navigator.userAgent)||navigator.platform==='MacIntel'));
   film=instantFilm(renderer,scene,camera,mobile);
   dialog.classList.toggle('inlinePhoto',mobile);
   el('downloadHint').hidden=save.hidden=mobile;
   view.hidden=!mobile;
   el('instantTips').textContent=document.body.classList.contains('touchMode')?
     '左手摇杆移动　右手按住升降　拖动转向　双指平移或捏合':'WASD 移动　Q 降 / E 升　拖动转向　空格拍照';
   dialog.showModal();
   if(!mobile)shutter.focus({preventScroll:true});
   showSelf.checked=showOthers.checked=showIds.checked=true;
   updateVisibility();zone(false);layout();redraw()
 }
 function stop(){
   resetTouch();keys.clear();cancelAnimationFrame(animation);animation=0
 }
 function dismiss(){
   showOptions(false);
   shot++;skip?.();skip=null;shoot=false;
   dialog.classList.remove('developing');
   stage.hidden=card.disabled=download.hidden=true;
   shutter.disabled=false;
   status.textContent='';
   card.className='';
   el('flashFx').classList.remove('fire');el('camFlash').classList.remove('fire');
   preview.close();previewImage.removeAttribute('src');
   if(photoURL){URL.revokeObjectURL(photoURL);photoURL=null}
   save.removeAttribute('href');
   print.width=print.height=1
 }
 function close(refresh=true){
   if(!dialog.open)return;
   stop();dismiss();dialog.close();
   film.dispose();film=null;
   if(refresh)redraw()
 }
 function develop(image){
   const id=shot;
   print.width=image.width;print.height=image.height;
   print.getContext('2d').putImageData(image,0,0);
   stage.hidden=false;
   void card.offsetWidth;
   card.disabled=false;card.title='跳过显像';card.setAttribute('aria-label',card.title);
   card.className='active';
   let skipped=false;
   const fast=new Promise(resolve=>{skip=()=>{skipped=true;resolve()}});
   const wait=list=>Promise.race([fast,Promise.all(list.map(a=>a.finished))]);
   dialog.classList.add('developing');
   el('flashFx').classList.add('fire');el('camFlash').classList.add('fire');
   const sheet=paper(image);
   const encoded=new Promise(resolve=>sheet.toBlob(blob=>{
     sheet.width=sheet.height=1;
     resolve(blob)
   },'image/png'));
   // On mobile only eject the paper here. Develop the full-size image in place.
   const animations=mobile?card.getAnimations():el('printVeil').getAnimations({subtree:true});
   Promise.all([encoded,wait(animations)]).then(async ([blob])=>{
     if(id!==shot)return;
     if(!blob)throw Error('Photo encoding failed');
     photoURL=URL.createObjectURL(blob);
     if(mobile){
       previewImage.src=photoURL;
       await previewImage.decode();
       if(id!==shot)return;
       const from=card.getBoundingClientRect();
       stage.hidden=true;
       showPreview();
       if(!skipped&&animations.length){
         const to=previewPaper.getBoundingClientRect();
         const transform=`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width})`;
         previewPaper.animate([{transform},{transform:'none'}],{duration:520,easing:'cubic-bezier(.23,1,.32,1)'})
       }
       const developing=previewPaper.getAnimations({subtree:true});
       await wait(developing);
       if(skipped&&id===shot)for(const a of developing)if(a.playState==='running')a.finish();
       if(id!==shot)return
     }else{
       card.className='done';card.title='点击收起';card.setAttribute('aria-label',card.title);
       card.disabled=false;
       const stamp=new Date().toISOString().replace(/[-:]/g,'').replace('T','-').slice(0,15);
       save.download='Campus-instant-'+stamp+'.png';
       save.href=photoURL;
       save.click()
     }
     dialog.classList.remove('developing');
     skip=null;download.hidden=shutter.disabled=false
   }).catch(error=>{
     if(id!==shot)return;
     dismiss();status.textContent='照片没能保存，请再拍一次';console.error(error)
   })
 }
 function capture(){
   if(!dialog.open||shutter.disabled)return;
   dismiss();shutter.disabled=shoot=true;redraw()
 }
 function render(){
   try{
     const image=film.render(frame.getBoundingClientRect(),near,shoot);
     shoot=false;
     if(image)develop(image)
   }catch(error){
     console.error('拍立得渲染失败',error);
     if(shutter.disabled){dismiss();status.textContent='拍摄失败，请重试'}
     else{close(false);scheduleView()}
   }
 }
 function startMoving(){
   if(!animation){last=performance.now();animation=requestAnimationFrame(move)}
 }
 function move(now){
   animation=0;
   const dt=clamp((now-last)/1000,0,.1);
   last=now;
   if(axis.power)delta.set(axis.x,0,axis.z).multiplyScalar(axis.power);
   else delta.set(keys.has('KeyD')-keys.has('KeyA'),0,keys.has('KeyS')-keys.has('KeyW')).normalize();
   // Height is world-aligned even when the lens points up or down.
   delta.applyQuaternion(camera.quaternion);
   if(lift&&dt>0)liftMoved=true;
   delta.y+=(lift||keys.has('KeyE')-keys.has('KeyQ'))*.5;
   camera.position.addScaledVector(delta,(near?1:6)*dt);
   if(delta.lengthSq())redraw();
   if(keys.size||axis.power||lift)animation=requestAnimationFrame(move)
 }
 window.addEventListener('keydown',e=>{
   const code=e.code;
   // A key held across closing the dialog must not start walking or flying.
   if(!dialog.open){
     if(e.repeat&&captured.has(code)){e.preventDefault();e.stopImmediatePropagation()}
     return
   }
   e.stopImmediatePropagation();
   if(preview.open||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
   if(code==='Space'&&(options.contains(e.target)||altitude.contains(e.target)))return;
   captured.add(code);
   if(code!=='KeyI'&&code!=='Space'&&!moves.includes(code))return;
   e.preventDefault();
   if(e.repeat)return;
   if(code==='KeyI')close();
   else if(code==='Space')capture();
   else{keys.add(code);startMoving()}
 },true);
 window.addEventListener('keyup',e=>{keys.delete(e.code);captured.delete(e.code)},true);
 window.addEventListener('blur',()=>{stop();captured.clear()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',()=>close(false));
 dialog.oncancel=e=>{
   e.preventDefault();
   if(options.hidden)close();
   else{showOptions(false);display.focus({preventScroll:true})}
 };
 const trigger=el('instantOpen');
 // Mobile browsers can omit click immediately after a look gesture.
 // Accept a short tap on the same button, keeping click for keyboard/mouse.
 let tap=null;
 trigger.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&e.isPrimary)tap={id:e.pointerId,x:e.clientX,y:e.clientY}
 });
 trigger.addEventListener('pointercancel',()=>{tap=null});
 trigger.addEventListener('pointerup',e=>{
    if(tap?.id!==e.pointerId)return;
    const start=tap;tap=null;
    if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return;
    const r=trigger.getBoundingClientRect();
    if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)open()
 });
 trigger.onclick=open;
 el('miniBack').onclick=()=>close();
 el('zoneNear').onclick=()=>zone(true);
 el('zoneFar').onclick=()=>zone(false);
 shutter.onclick=capture;card.onclick=()=>skip?skip():dismiss();
 // A missed release must not turn the next drag into a two-finger pan.
 function prunePointers(){
   for(const id of pointers.keys()){
     if(!surface.hasPointerCapture(id))pointers.delete(id)
   }
 }
 surface.onpointerdown=e=>{
   if(e.button!==0)return;
   prunePointers();
   if(pointers.size>=2)return;
   surface.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
 };
 surface.onpointermove=e=>{
   if(pointers.size>1)prunePointers();
   const p=pointers.get(e.pointerId);
   if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y;
   const scale=62/60/frame.clientHeight;
   if(pointers.size===1){
     camera.rotation.y-=dx*scale;
     camera.rotation.x=clamp(camera.rotation.x-dy*scale,-1.565,1.565);
     p.set(e.clientX,e.clientY)
   }else{
     const [a,b]=pointers.values(),distance=a.distanceTo(b);
     p.set(e.clientX,e.clientY);
     const step=scale*(near?.5:3.6);
     camera.translateX(-dx*step/2);camera.translateY(dy*step/2);
     camera.translateZ((distance-a.distanceTo(b))*step)
   }
   scheduleView()
 };
 surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>pointers.delete(e.pointerId);
 return {camera,open,close,render,layout,pause(){stop();film?.dispose()},get shooting(){return shoot},get session(){return session},get hideSelf(){return !showSelf.checked},get active(){return dialog.open},get hideOthers(){return !showOthers.checked},get hideIds(){return !showIds.checked}}
}
