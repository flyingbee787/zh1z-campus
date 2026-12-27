// Budgets are measured in rendered pixels. The ladder is built once per
// viewport so crossing a quality boundary can never increase the workload.
export function budgets(width,height,dpr,touch){
 const native=Math.min(dpr,touch?1.25:1.65);
 const pixels=Math.max(1,width*height)*native*native;
 const top=Math.min(pixels,touch?1800000:3700000);
 const fast=Math.min(pixels*.64,touch?1200000:2300000);
 const low=Math.min(pixels*.45,touch?850000:1200000);
 const steps=[top,fast,Math.sqrt(fast*low),low].filter((p,i,all)=>!i||p<all[i-1]*.96);
 const ratio=p=>native*Math.sqrt(p/pixels);
 return {full:native,fast:ratio(fast),low:ratio(low),auto:steps.map(ratio)}
}

export function controller(touch,steps){
 let index=0,prev=null,mean=0,slow=0,fast=0,hold=0;
 function reset(){prev=null;mean=slow=fast=0}
 function move(now){
    const dt=prev===null?0:now-prev;
    if(dt>200)reset();
    if(dt>0&&dt<4)return false;
    prev=now;
    if(now<hold||dt<4||dt>200)return false;
    // Ignore the first frame after a buffer resize. A long compilation or
    // loading pause must not count as a sustained drop in frame rate.
    mean=mean?mean+(dt-mean)*.14:Math.min(dt,24);
    slow=mean>(touch?30:24)?slow+dt:0;
    fast=mean<(touch?22:19.5)?fast+dt:0;
    if(slow>=1000&&index<steps.length-1)index++;
    else if(fast>=3400&&index>0)index--;
    else return false;
    reset();hold=now+500;return true
 }
 return {move,reset,get index(){return index},get ratio(){return steps[index]},
   idle(){reset();hold=0;const changed=index!==0;index=0;return changed}}
}

const valid=['auto','full','fast','low'];
const text={
 auto:'移动时自动调节，停稳后恢复清晰度。',
 full:'按设备原有清晰度渲染，适合欣赏细节。',
 fast:'限制渲染像素，使用轻量孔雀，适合持续移动。',
 low:'降低渲染分辨率，使用轻量孔雀。可再将水面改为仅波纹。'
};
export function screenQuality(renderer,refresh){
 const get=id=>document.getElementById(id);
 const key='zhyz.quality.v1',selector=get('qualityMode');
 const touch=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
 const query=new URL(location.href).searchParams.get('quality');
 let saved;
 try{saved=localStorage.getItem(key)}catch{}
 let mode=valid.includes(query)?query:valid.includes(saved)?saved:'auto';
 let table,auto,timer=0,lastMotion=-Infinity,waitForFrame=0;
 const canvas=renderer.domElement;
 function apply(force=false){
    const ratio=mode==='auto'?auto.ratio:table[mode];
    if(force||Math.abs(renderer.getPixelRatio()-ratio)>.00001){
       renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio)
    }
    const pct=Math.round(ratio/table.full*100);
    get('qualityValue').textContent=(mode==='auto'?'自动 · ':'')+pct+'%';
    get('pixels').textContent=canvas.width+' × '+canvas.height;
    get('perfNote').textContent=text[mode];
    selector.value=mode;
    for(const button of get('qualityButtons').children){
       const active=button.dataset.mode===mode;
       button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active)
    }
 }
 function pause(){
    clearTimeout(timer);timer=0;
    cancelAnimationFrame(waitForFrame);waitForFrame=0;
    lastMotion=-Infinity;auto?.reset()
 }
 function resize(){
    pause();table=budgets(innerWidth,innerHeight,devicePixelRatio||1,touch);
    auto=controller(touch,table.auto);
    apply(true)
 }
 function change(next){
    if(!valid.includes(next))return;
    mode=next;
    try{localStorage.setItem(key,mode)}catch{}
    const url=new URL(location.href);
    if(url.searchParams.has('quality')){
       url.searchParams.delete('quality');history.replaceState(history.state,'',url)
    }
    pause();auto.idle();apply();refresh()
 }
 function settle(){
    timer=0;
    const remaining=1800-(performance.now()-lastMotion);
    if(remaining>0){timer=setTimeout(settle,remaining);return}
    if(auto.idle()){apply();refresh()}
 }
 function sample(active){
    if(mode!=='auto'||!active)return;
    lastMotion=performance.now();
    // Use a single timestamp per painted frame, even when several inputs
    // arrive together. Sparse events are not evidence of missed frames.
    const time=document.timeline?.currentTime??lastMotion;
    if(auto.move(time))apply();
    if(auto.index&&!timer)timer=setTimeout(settle,1800);
    cancelAnimationFrame(waitForFrame);
    waitForFrame=requestAnimationFrame(()=>{
       waitForFrame=requestAnimationFrame(()=>{waitForFrame=0;auto.reset()})
    })
 }
 for(const b of get('qualityButtons').children)b.onclick=()=>{b.blur();change(b.dataset.mode)};
 selector.onchange=()=>{selector.blur();change(selector.value)};
 resize();
 return {resize,pause,sample,get mode(){return mode},
    get reduced(){return mode==='fast'||mode==='low'||mode==='auto'&&auto.index>0},
    get light(){return mode==='fast'||mode==='low'}}
}
