// The Three.js renderer and water system restore their own GL objects.
// Resume only after all listeners have run, then refresh the shadow map.
export function graphicsRecovery(renderer,{pause,resume,water}){
 const dialog=document.getElementById('contextLost'),status=document.getElementById('recoveryStatus');
 const canvas=renderer.domElement;
 let paused=false,restore=0,timeout=0,finish=null;
 function lost(event){
    event.preventDefault();
    if(paused)return;
    paused=true;cancelAnimationFrame(restore);pause();
    status.textContent='正在恢复画面。你可以稍等，或用省电画质重新进入。';
    if(!dialog.open)dialog.showModal();
    timeout=setTimeout(()=>{status.textContent='恢复需要较长时间。建议用省电画质重新进入，或关闭其他占用显存的页面。'},8500)
 }
 function restored(){
    if(!paused)return;
    clearTimeout(timeout);
    status.textContent='正在恢复场景…';
    restore=requestAnimationFrame(()=>{
       if(renderer.getContext().isContextLost())return;
       try{
          paused=false;
          renderer.shadowMap.needsUpdate=true;
          resume();
          finish?.();finish=null;
          dialog.close()
       }catch(error){
          paused=true;pause();console.warn('图形恢复失败',error);
          status.textContent='画面未能恢复，请重新进入校园。'
       }
    })
 }
 canvas.addEventListener('webglcontextlost',lost);
 canvas.addEventListener('webglcontextrestored',restored);
 dialog.oncancel=e=>e.preventDefault();
 window.addEventListener('keydown',e=>{
    if(paused){e.stopImmediatePropagation();if(e.key==='Escape')e.preventDefault()}
 },true);
 document.getElementById('reloadNormal').onclick=()=>location.reload();
 document.getElementById('reloadLow').onclick=()=>{
    const url=new URL(location.href);url.searchParams.set('quality','low');
    url.searchParams.set('recoverWater',water.value==='off'?'off':'waves');
    try{
       localStorage.setItem('zhyz.quality.v1','low');
       localStorage.setItem('zhyz.water.v1',url.searchParams.get('recoverWater'))
    }catch{}
    location.replace(url.href)
 };
 return {get paused(){return paused},wait:()=>paused?new Promise(resolve=>{finish=resolve}):Promise.resolve()}
}
