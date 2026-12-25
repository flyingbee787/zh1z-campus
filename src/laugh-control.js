import {prepareLaugh,laughLoop} from './laugh-audio.js';

// A quick tap on 牛来 plays one whole call, even if the user lifts their
// finger before Web Audio has resumed. A real hold loops until released.
export function laughControl(canStart,changed){
 const button=document.getElementById('laugh');
 let character,source,serial=0,pressedAt=null,keyboard=false,buttonKey=false,pointer=null;
 const held=()=>keyboard||buttonKey||pointer!==null;
 function setCharacter(id){
    if(character===id)return;
    release();character=id;
    const calling=id==='niulai';
    button.classList.toggle('call',calling);
    button.querySelector('.actionName').textContent=calling?'喊妈妈':'笑';
    button.setAttribute('aria-label',calling?'喊妈妈，按住 E 可连续喊':'按住捧腹大笑');
    button.title=calling?'点一下喊一声妈妈，按住 E 或按钮连续喊，松开停止':'按住 E 或长按按钮捧腹大笑，松开停止'
 }
 function stop(){
    if(pressedAt===null)return;
    pressedAt=null;serial++;
    if(source){
       source.onended=null;source.stop();source.disconnect();source=null
    }
    button.setAttribute('aria-pressed','false');
    changed(false)
 }
 async function press(){
    const playing=pressedAt!==null;
    pressedAt=performance.now();
    if(playing){
       if(source)source.loop=true;
       return
    }
    const ticket=++serial;
    button.setAttribute('aria-pressed','true');
    changed(true);
    try{
       const audio=await prepareLaugh();
       if(ticket!==serial)return;
       source=laughLoop(audio,character);
       source.loop=held();
       source.onended=()=>{if(ticket===serial)stop()};
       source.connect(audio.context.destination);source.start()
    }catch(e){
       if(ticket===serial){stop();console.warn('角色音效未能播放',e.message)}
    }
 }
 function lift(){
    if(held()||pressedAt===null)return;
    if(character==='niulai'&&performance.now()-pressedAt<350){
       if(source)source.loop=false;
       return
    }
    stop()
 }
 // Moving, switching character or leaving the page also cancels a one-shot.
 function release(){
    keyboard=buttonKey=false;pointer=null;stop()
 }
 function key(e){
    if(e.code!=='KeyE'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||
       e.target.closest?.('input,textarea,select,[contenteditable]')||!canStart())return;
    e.preventDefault();
    if(!e.repeat){keyboard=true;press()}
 }
 window.addEventListener('keyup',e=>{if(e.code==='KeyE'&&keyboard){keyboard=false;lift()}},true);
 button.onpointerdown=e=>{
    if(e.button!==0||pointer!==null||!canStart())return;
    e.preventDefault();button.setPointerCapture(e.pointerId);
    pointer=e.pointerId;press()
 };
 window.addEventListener('pointerup',e=>{if(pointer===e.pointerId){pointer=null;lift()}},true);
 const cancel=e=>{if(pointer===e.pointerId)release()};
 window.addEventListener('pointercancel',cancel,true);
 button.addEventListener('lostpointercapture',cancel);
 button.onclick=e=>{
    if(!e.detail&&character==='niulai'&&pressedAt===null&&canStart())press()
 };
 button.oncontextmenu=e=>e.preventDefault();
 button.onkeydown=e=>{
    if((e.code==='Space'||e.code==='Enter')&&canStart()){
       e.preventDefault();e.stopPropagation();
       if(!e.repeat){buttonKey=true;press()}
    }
 };
 button.onkeyup=e=>{if(buttonKey&&['Space','Enter'].includes(e.code)){buttonKey=false;lift()}};
 button.onblur=()=>{if(buttonKey){buttonKey=false;lift()}};
 window.addEventListener('pagehide',release);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',release);
 return {key,release,setCharacter}
}
