// Run after start.py --build. Uses only a new loopback room.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {setTimeout:pause}=require('node:timers/promises');
const {once}=require('node:events');
const {createServer}=require('node:net');
const base='http://127.0.0.1:18784/';
async function main(){
 for(const port of [18784,18785]){
   const probe=createServer().listen(port,'127.0.0.1');
   await once(probe,'listening');
   probe.close();
 }
 const py=process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python';
 const service=spawn(py,['-B','online/preview.py'],{stdio:'inherit'});
 let b;
 try{
   for(let i=0;i<50;i++){
     if(service.exitCode!==null)throw Error('Local server exited');
     try{if((await fetch(base,{method:'HEAD'})).ok)break}catch{}
     await pause(100)
   }
   b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',
     args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
   const errors=[],pages=[];
   for(const mobile of [false,true]){
     const p=await b.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:720}});
     pages.push(p);
     p.on('pageerror',e=>errors.push(e.message));
     p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))errors.push(r.url())});
     p.on('websocket',s=>{if(s.url()!=='ws://127.0.0.1:18785/campus/live')errors.push(s.url())});
     await p.goto(base+(mobile?'campus/':''),{timeout:60000});
     await p.waitForSelector('#cover',{state:'detached',timeout:90000});
     await p.waitForFunction(()=>parseInt(document.getElementById('liveCount').textContent)>0);
     if(mobile)await p.tap('#broom');else await p.keyboard.press('f');
     await p.waitForSelector('body.riding',{state:'attached'});
     assert(await p.isHidden('#laugh'));
     if(mobile)assert(await p.isVisible('#touchAltitude button:first-child'));
     await p.waitForFunction(()=>document.querySelector('#walkState').textContent.includes('扫帚'));
     await p.locator('#broom').click();
     await p.waitForFunction(()=>!document.body.classList.contains('riding'));
     assert(await p.isVisible('#laugh'));
     assert.equal(await p.locator('#tipCampus,#downloadAssets,#sendIdea').count(),0);
     assert.ok((await p.locator('#warp option').evaluateAll(os=>os.map(o=>o.value))).includes('football'));
     console.log(mobile?'mobile':'desktop',await p.textContent('#liveCount'))
   }
   const [desktop,phone]=pages;
   for(const p of pages)await p.waitForFunction(()=>parseInt(document.getElementById('liveCount').textContent)===2);
   assert(await phone.isVisible('#touchBar #warp'));
   for(const p of pages){
     for(const [key,label] of [['senior','藤廊'],['portico','图书馆'],['dormDeck','门楼阳台'],['theater','梦想剧场'],['clinic','校医室'],['diningGate','二饭堂（二饭） · 正门'],['diningGallery','二楼外廊'],['quad',' · 内院'],['quadstairs','回转梯'],['quadwash','洗漱区']]){
       await p.evaluate(key=>location.hash=key,key);
       await p.waitForFunction(label=>document.getElementById('walkState').textContent.includes(label),label);
     }
     await p.selectOption('#warp','plaza');
   }
   await desktop.keyboard.down('e');await pause(350);await desktop.keyboard.up('e');
   await phone.tap('#touchChat');
   await desktop.click('#chatBtn');
   await desktop.selectOption('#scope','all');
   await desktop.fill('#words','本地联机测试');
   await desktop.press('#words','Enter');
   await phone.locator('#messages').getByText('本地联机测试',{exact:false}).first().waitFor({timeout:8000});
   assert.deepEqual(errors,[]);
   console.log('PASS desktop + mobile, two local players, chat, no external requests')
 }finally{
   await b?.close();
   service.kill()
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
