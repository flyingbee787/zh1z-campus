// Run after start.py --build. Uses only a new loopback room.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {setTimeout:pause}=require('node:timers/promises');
const {once}=require('node:events');
const {createServer}=require('node:net');
const base='http://127.0.0.1:18784/';
function seenAppearance(socket,name,character,kit){
 return socket.waitForEvent('framereceived',{timeout:8000,predicate:({payload})=>{
   if(typeof payload!=='string')return false;
   const [op,rows,,outfits,characters]=JSON.parse(payload);
   if(op!=='list')return false;
   const player=rows.find(row=>row[1]===name);
   return player&&(characters?.[player[0]]??'frog')===character&&
      (kit===undefined||(outfits?.[player[0]]??0)===kit)
 }})
}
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
   const errors=[],pages=[],sockets=new Map();
   for(const mobile of [false,true]){
     const p=await b.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:720}});
     pages.push(p);
     await p.addInitScript(mobile=>{
       const key='zhyz.look.v2';
       if(!mobile&&!localStorage.getItem(key)){
         localStorage.setItem(key,JSON.stringify({name:'旧角色',character:'duck',color:5,kit:8}))
       }
       // Observe actual Web Audio playback, including short taps and nearby players.
       window.voices=[];
       const start=AudioBufferSourceNode.prototype.start;
       AudioBufferSourceNode.prototype.start=function(...args){
         window.voices.push(this);
         this.addEventListener('ended',()=>{this.finished=true});
         return start.apply(this,args)
       }
     },mobile);
     p.on('pageerror',e=>errors.push(e.message));
     p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))errors.push(r.url())});
     p.on('websocket',s=>{
       if(s.url()!=='ws://127.0.0.1:18785/campus/live')errors.push(s.url());
       else sockets.set(p,s)
     });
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
   const desktopName=await desktop.textContent('#liveName'),phoneName=await phone.textContent('#liveName');
   // Unlock audio on the receiving device with a real gesture.
   await phone.tap('#touchMore');await phone.tap('#touchClose');
   await desktop.locator('#lookBtn').click();
   assert.equal(desktopName,'旧角色');
   assert.deepEqual(await desktop.locator('#characterChoices button').evaluateAll(bs=>bs.map(b=>b.dataset.character)),['frog','niulai']);
   assert.equal(await desktop.textContent('#dyes [aria-pressed=true]'),'薄荷青');
   assert.equal(await desktop.getAttribute('#kits button[value="8"]','aria-pressed'),'true');
   const niulai=desktop.getByRole('button',{name:'牛来',exact:true});
   const trackUniform=desktop.locator('#kits button[value="9"]');
   assert.equal(await desktop.getByRole('button',{name:'奶蛙',exact:true}).getAttribute('aria-pressed'),'true');
   await Promise.all([seenAppearance(sockets.get(phone),desktopName,'niulai',8),niulai.click()]);
   assert.equal(await niulai.getAttribute('aria-pressed'),'true');
   await Promise.all([
     seenAppearance(sockets.get(phone),desktopName,'niulai',9),
     trackUniform.click()
   ]);
   assert.equal(await desktop.textContent('#dyes [aria-pressed=true]'),'蜜橘');
   await desktop.locator('#closeLive').click();
   assert.equal((await desktop.innerText('#laugh')).replace(/\s/g,''),'按住E喊妈妈');
   await desktop.keyboard.press('f');
   await desktop.waitForSelector('body.riding',{state:'attached'});
   assert(await desktop.isHidden('#laugh'));
   await desktop.keyboard.press('f');
   await desktop.waitForFunction(()=>!document.body.classList.contains('riding'));
   await pause(950);
   await desktop.click('#laugh');
   for(const p of pages)await p.waitForFunction(()=>window.voices.some(s=>s.buffer.duration>2),null,{timeout:6000});
   assert.equal(await desktop.evaluate(()=>window.voices[0].loop),false);
   await desktop.waitForFunction(()=>window.voices[0].finished&&document.getElementById('laugh').ariaPressed==='false',null,{timeout:8000});
   assert.equal(await desktop.evaluate(()=>window.voices.length),1);
   await desktop.keyboard.down('e');await pause(500);
   assert(await desktop.evaluate(()=>window.voices.at(-1).loop&&!window.voices.at(-1).finished));
   await desktop.keyboard.up('e');
   assert.equal(await desktop.getAttribute('#laugh','aria-pressed'),'false');
   await phone.tap('#touchMore');
   await phone.tap('#touchAvatar');
   await Promise.all([
     seenAppearance(sockets.get(desktop),phoneName,'niulai'),
     phone.getByRole('button',{name:'牛来',exact:true}).tap()
   ]);
   await phone.tap('#closeLive');
   assert.equal((await phone.innerText('#laugh')).trim(),'喊妈妈');
   await phone.tap('#laugh');
   await phone.waitForFunction(()=>window.voices.some(s=>!s.finished&&!s.loop&&s.buffer.duration>2));
   await phone.tap('#touchMore');
   await phone.tap('#touchAvatar');
   await Promise.all([
     seenAppearance(sockets.get(desktop),phoneName,'frog'),
     phone.getByRole('button',{name:'奶蛙',exact:true}).tap()
   ]);
   await phone.tap('#closeLive');
   assert.equal((await phone.innerText('#laugh')).trim(),'按住笑');
   assert.equal(await phone.getAttribute('#laugh','aria-pressed'),'false');
   await phone.keyboard.down('e');await pause(350);
   assert(await phone.evaluate(()=>window.voices.at(-1).buffer.duration<2&&window.voices.at(-1).loop));
   await phone.keyboard.up('e');
   await phone.tap('#touchChat');
   await desktop.click('#chatBtn');
   await desktop.selectOption('#scope','all');
   await desktop.fill('#words','本地联机测试');
   await desktop.press('#words','Enter');
   await phone.locator('#messages').getByText('本地联机测试',{exact:false}).first().waitFor({timeout:8000});
   await desktop.reload({timeout:60000});
   await desktop.waitForSelector('#cover',{state:'detached',timeout:90000});
   await desktop.locator('#lookBtn').click();
   assert.equal(await niulai.getAttribute('aria-pressed'),'true');
   assert.equal(await trackUniform.getAttribute('aria-pressed'),'true');
   assert.deepEqual(errors,[]);
   console.log('PASS desktop + mobile, character migration, switching, tap / hold audio, nearby sound, saved appearance, chat, no external requests')
 }finally{
   await b?.close();
   service.kill()
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
