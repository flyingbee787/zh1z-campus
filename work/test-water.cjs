// Serve a verified local build with start.py --no-open before running.
// The test bundle adds camera control and counters; the shipped bundle has neither.
const {chromium,devices}=require('playwright-core');
const esbuild=require('esbuild');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:pause}=require('node:timers/promises');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const out=path.join(root,'output/water-validation');
const origin='http://127.0.0.1:18784';
const baseline=process.env.WATER_BASE??'ce0c983';
const quick=process.argv.includes('--quick');
const headful=process.argv.includes('--headful');

// All positions use the map convention [x, y, height].
const scenes=[
 {id:'west',surface:'garden',from:[-117.1,14.48,2],to:[-106.7,10.8,.28],fov:43},
 {id:'east',surface:'garden',from:[-78.4,17,2.1],to:[-84,19,.7],fov:54},
 {id:'creek',surface:'garden',from:[-95,11,2.1],to:[-91,17,.4],fov:51},
 {id:'lanes',surface:'pool',from:[-37.4,5,2.6],to:[-16,16.1,-1.45],fov:52},
 {id:'basin',surface:'basin',from:[-25.4,-28.35,1.17],to:[-26.24,-27.32,.47],fov:49}
];
const dry=[
 {id:'roof',from:[-35.4,6.1,10.1],to:[-19,16,.3],fov:54}, // A water sightline through the roof slab.
 {id:'pool-wall',from:[-48.5,16,1.10],to:[-29,16,.3],fov:40},
 {id:'canopy',from:[-52.9,56.2,14.4],to:[-55.4,56.6,12.1],fov:54},
 {id:'fountain',from:[-100,178.7,4.8],to:[-94,182,.18],fov:54},
 {id:'wash',hash:'quadwash'},
 {id:'atrium',hash:'waters'},
 {id:'bottles',hash:'bottles'},
 {id:'dispenser',hash:'drinking'},
 {id:'tree-bed',from:[-143,-154,3.6],to:[-150,-161,.28],fov:56},
 {id:'flower-bed',from:[-84,-113,2.6],to:[-92,-115,.6],fov:54}
];
const routeAway={from:[35,210,3.6],to:[46,143,1.2],fov:56};
const hooks=`
const testDraws=[],testReflections=[];
let testWaterRequests=0, testRecording=null,testMirrors=0,testSegment='';
const renderTest=webgl.render.bind(webgl);
webgl.render=(world,view)=>{
   renderTest(world,view);
   if(view.name.startsWith('Water reflection ')){
      const {width,height}=webgl.getRenderTarget();
      testReflections.push({id:view.name.split(' ').at(-1),width,height,segment:testSegment})
   }else if(webgl.getRenderTarget())testMirrors++;
};
function testPose(shot, moving=false){
   if(visit)endWalk();
   if(section)restoreCampus();
   camera=fly;orbit.enabled=false;
   fly.fov=shot.fov;fly.updateProjectionMatrix();
   fly.position.copy(point(shot.from));fly.lookAt(point(shot.to));
   redraw(moving)
}
function takeStats(){
   const stats={draws:testDraws.splice(0),reflections:testReflections.splice(0),requests:testWaterRequests,mirrors:testMirrors};
   testWaterRequests=testMirrors=0;
   return stats
}
window.waterQA={
   pose:testPose,night:setNight,takeStats,
   overview:()=>{if(camera===fly)setFlying(false);frame(0)},
   state:()=>({
      entries:visibleSet.water?.qa()??[],pending:typeof waterTimer==='number'&&!!waterTimer,
      night,hidden:document.hidden,section:!!section,colored,trees,from:fly.position.toArray(),
      visit:visit?.place,position:visit?['x','y','z'].map(axis=>player.motor.position[axis]):null,yaw:fly.rotation.y,
      gpu:webgl.getContext().getParameter(webgl.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL),
      pixels:[webgl.domElement.width,webgl.domElement.height]
   }),
   runRoute:(shots, duration)=>new Promise((resolve,reject)=>{
      const start=performance.now();
      function step(){
         try{
            const elapsed=performance.now()-start;
            if(elapsed>=duration){testSegment='';resolve(takeStats());return}
            const part=elapsed/duration*shots.length,index=Math.floor(part),t=part-index;
            const shot=shots[index],scale=shot.id==='basin'?.16:1.55;
            testSegment=shot.id;
            const dx=Math.sin(t*Math.PI*2)*scale,dy=Math.sin(t*Math.PI)*scale*.52;
            const from=[shot.from[0]+dx,shot.from[1]+dy,shot.from[2]];
            const to=[shot.to[0]+dx*.18,shot.to[1],shot.to[2]];
            testPose({...shot,from,to},true);
            requestAnimationFrame(step)
         }catch(error){reject(error)}
      }
      requestAnimationFrame(step)
   }),
   recordStart(){
      const stream=webgl.domElement.captureStream(24);
      const mimeType=MediaRecorder.isTypeSupported('video/mp4')?'video/mp4':'video/webm;codecs=vp8';
      const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2200000});
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      testRecording={recorder,stream,chunks};
      recorder.start();
   },
   recordStop(){
      return new Promise(resolve=>{
         const {recorder,stream,chunks}=testRecording;
         recorder.onstop=()=>{
            stream.getTracks().forEach(t=>t.stop());
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.readAsDataURL(new Blob(chunks,{type:recorder.mimeType}));
         };
         recorder.stop();
      })
   }
};
// Keep the two performance runs independent of room traffic.
document.body.removeAttribute('data-live');
`;
function bundle(before){
 const files=new Set(['viewer.js','preview-mesh.js','night.js']);
 const ways=JSON.parse(read('src/site.json')).ways;
 const bend=JSON.parse(read('src/ground.json')).theaterBend;
 if(bend)ways[19].points.splice(-8,4,...bend);
 const plan={walls:Object.values(ways).filter(v=>v.tags.building).map(v=>v.points),
    roads:[18,19,20,23,190,193,216,226,231,70].map(k=>ways[k].points)};
 return esbuild.build({
    entryPoints:[path.join(root,'src/viewer.js')],nodePaths:[path.join(__dirname,'node_modules')],bundle:true,minify:true,write:false,
    define:{niulaiVoice:'""',campusPlan:JSON.stringify(plan),border:JSON.stringify(ways['34'].points)},
    plugins:[{name:'water-verification',setup(build){
       build.onLoad({filter:/[\\/](viewer|preview-mesh|night|water)\.js$/},args=>{
          const name=path.basename(args.path);
          const source=before&&files.has(name)?
             execFileSync('git',['show',baseline+':src/'+name],{cwd:root,encoding:'utf8'}):read('src/'+name);
          let contents=source;
          if(name==='viewer.js'){
             contents=source.replace('start().catch',hooks+'\nstart().catch')
                .replace('function redraw(moving=false){','function redraw(moving=false){\n const testStart=performance.now();')
                .replace(/stats\(moving\);/,'testDraws.push([performance.now(),performance.now()-testStart,webgl.info.render.calls,testSegment]);stats(moving);')
                .replace('if(water.wantsFrame())scheduleView(false,true);','if(water.wantsFrame()){testWaterRequests++;scheduleView(false,true)}');
             assert.ok(contents.includes('testDraws.push(')&&contents.includes('testStart=performance.now()'));
          }
          if(name==='water.js'){
             contents=source.replace('return {register,has:',`return {qa:()=>entries.map(e=>({
                id:e.id, material:e.mesh.material.name, area:e.area, eligible:e.eligible, visible:e.visible,
                mirror:e.uniforms.waterHasReflection.value, failed:!!e.failed
             })),register,has:`);
             assert.ok(contents.includes('qa:()=>entries.map('));
          }
          return {contents,loader:'js'};
       })
    }}]
 }).then(result=>result.outputFiles[0].text);
}
const desktop={viewport:{width:999,height:540},deviceScaleFactor:1};
const phone={...devices['iPhone 13 landscape'],defaultBrowserType:undefined,viewport:{width:844,height:390}};
const quantile=(data,q)=>[...data].sort((a,b)=>a-b)[Math.floor(q*(data.length-1))]??0;
function summary(data,duration){
 const {draws,requests,reflections,mirrors}=data;
 const round=x=>+x.toFixed(2);
 return {frames:draws.length,fps:round(draws.length*1000/duration),requests,mirrors,
    frameP50:round(quantile(draws.slice(1).map((d,i)=>d[0]-draws[i][0]),.50)),
    frameP95:round(quantile(draws.slice(1).map((d,i)=>d[0]-draws[i][0]),.95)),
    cpuP50:round(quantile(draws.map(d=>d[1]),.50)),cpuP95:round(quantile(draws.map(d=>d[1]),.95)),
    callsP50:quantile(draws.map(d=>d[2]),.50),
    reflectionCount:reflections.length,targets:[...new Set(reflections.map(r=>r.id+' '+r.width+'×'+r.height))]};
}
const state=p=>p.evaluate(()=>waterQA.state());
async function sample(p,time){
 await p.evaluate(()=>waterQA.takeStats());
 await pause(time);
 return summary(await p.evaluate(()=>waterQA.takeStats()),time);
}
async function screenshot(p,file){
 await p.screenshot({path:path.join(out,file),animations:'disabled'});
}
async function saveRecording(p,key){
 const url=await p.evaluate(()=>waterQA.recordStop());
 const ext=url.startsWith('data:video/mp4')?'mp4':'webm';
 const bytes=Buffer.from(url.split(',')[1],'base64');
 assert.ok(bytes.length>5000,'Recording has no video frames: '+key);
 const file=key+'.'+ext;
 fs.writeFileSync(path.join(out,file),bytes);
 return file;
}
async function pose(p,shot,night){
 await p.evaluate(({shot,night})=>{
    waterQA.pose(shot);
    if(night!==undefined&&waterQA.state().night!==night)waterQA.night(night);
 },{shot,night});
}
function visible(p,id){
 return p.waitForFunction(id=>waterQA.state().entries.some(e=>e.id===id&&e.visible&&!e.failed),id);
}
async function noWater(p){
 const data=await sample(p,850);
 assert.equal(data.requests,0);
 assert.equal(data.reflectionCount,0);
 assert.equal((await state(p)).pending,false);
 return data;
}
async function backgroundCheck(page){
 const background=await page.context().newPage();
 await background.bringToFront();
 await pause(400);
 const native=(await state(page)).hidden;
 // Some automated Chromium windows keep all attached tabs "visible". Also
 // exercise the Page Visibility event while the browser still runs timers.
 if(!native)await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
 });
 try{
    assert.equal((await state(page)).hidden,true);
    return {hidden:true,method:native?'tab':'event',...await noWater(page)};
 }finally{
    if(!native)await page.evaluate(()=>{
       delete document.hidden;
       document.dispatchEvent(new Event('visibilitychange'));
    });
    await background.close();
    await page.bringToFront();
 }
}
async function open(browser,options,script,errors){
 const context=await browser.newContext(options);
 const p=await context.newPage();
 p.on('pageerror',e=>{errors.push(e.stack);console.error(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
 await p.route(/\/tour-[a-f0-9]{16}\.js$/,route=>route.fulfill({contentType:'application/javascript',body:script}));
 // Both device runs exercise the high quality path, including mobile.
 await p.addInitScript(()=>localStorage.setItem('zhyz.water.v1','full'));
 await p.goto(origin+'/#fly',{timeout:90000});
 await p.waitForSelector('#cover',{state:'detached',timeout:90000});
 await p.addStyleTag({content:'body.waterQA > :not(#stage){visibility:hidden!important}'});
 await p.evaluate(()=>document.body.classList.add('waterQA'));
 return p;
}
async function verifyScene(page,shot,device,after){
 const result={};
 for(const night of [false,true]){
    const mode=night?'night':'day';
    await pose(page,shot,night);
    if(after)await visible(page,shot.surface);
    await pause(after?430:150);
    if(!quick)await screenshot(page,[device,shot.id,after?'after':'before',mode].join('-')+'.png');
    if(after){
       assert.equal((await state(page)).entries.find(e=>e.id===shot.surface).mirror,shot.surface!=='basin');
       const record=!quick&&device==='desktop';
       if(record)await page.evaluate(()=>waterQA.recordStart());
       const ms=quick?700:device==='desktop'?15000:2750;
       result[mode]=await sample(page,ms);
       if(record)result[mode].video=await saveRecording(page,shot.id+'-'+mode);
       if(shot.surface!=='basin')assert.ok(result[mode].requests>0,shot.id+' '+mode+' does not refresh when still');
       else assert.equal(result[mode].reflectionCount,0);
       assert.equal(result[mode].reflectionCount,0,shot.id+' '+mode+' rebuilt a static reflection');
    }
 }
 if(!after)return result;
 if(shot.id==='west'){
    const duringZoom=await page.evaluate(shot=>[.55,1.1].map(delta=>{
       waterQA.pose({...shot,fov:shot.fov+delta},true);
       return waterQA.state().entries.find(e=>e.id==='garden').mirror;
    }),shot);
    assert.deepEqual(duringZoom,[true,true],'The pond should keep its reflection between zoom updates');
 }
 const scale=shot.surface==='basin'?.26:.8;
 const side={...shot,from:[shot.from[0]+scale,shot.from[1]+scale,shot.from[2]],
    to:[shot.to[0]+scale*2,shot.to[1]+scale,shot.to[2]]};
 await pose(page,side);
 await visible(page,shot.surface);
 await pause(370);
 result.side=await state(page);
 if(shot.surface!=='basin')assert.equal(result.side.entries.find(e=>e.id===shot.surface).mirror,true);
 if(!quick)await screenshot(page,[device,shot.id,'turned'].join('-')+'.png');
 const far={...shot,from:[shot.from[0],shot.from[1],shot.surface==='basin'?12:105]};
 await pose(page,far);
 result.far=await noWater(page);
 await pose(page,shot);
 await visible(page,shot.surface);
 result.nearAgain=(await state(page)).entries.find(e=>e.id===shot.surface);
 return result;
}
async function main(){
 fs.mkdirSync(out,{recursive:true});
 const [before,after]=await Promise.all([bundle(true),bundle(false)]);
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL??'chrome',headless:!headful});
 const report={baseline,version:browser.version(),devices:{}},errors=[];
 try{
    for(const [device,options] of Object.entries({desktop,phone})){
       const record=report.devices[device]={scenes:{},dry:{}};
       for(const [name,script] of Object.entries({before,after})){
          if(quick&&name==='before')continue;
          const page=await open(browser,options,script,errors);
          const current=name==='after';
          try{
             for(const shot of scenes){
                const result=await verifyScene(page,shot,device,current);
                if(current)record.scenes[shot.id]=result;
                assert.deepEqual(errors,[]);
                console.log(device,name,shot.id,current?'day / night / pan / far / return':'day / night');
             }
             if(current){
                const entries=(await state(page)).entries;
                assert.deepEqual(entries.map(e=>e.id).sort(),['basin','garden','pool']);
                assert.deepEqual(entries.map(e=>e.material).sort(),['Pond','Pool','PoolBlue']);
                await pose(page,routeAway,false);
                for(const shot of dry){
                   if(shot.hash)await page.evaluate(hash=>location.hash=hash,shot.hash);
                   else await pose(page,shot);
                   await pause(500);
                   record.dry[shot.id]=await noWater(page);
                   if(!quick)await screenshot(page,[device,'dry',shot.id].join('-')+'.png');
                }
                await page.evaluate(()=>location.hash='hallmirror');
                await page.waitForFunction(()=>waterQA.state().visit==='一楼仪容镜');
                record.hallMirror=(await page.evaluate(()=>waterQA.takeStats())).mirrors;
                assert.ok(record.hallMirror>0);
                await page.evaluate(()=>location.hash='garden');
                await page.waitForFunction(()=>waterQA.state().visit==='耕读园');
                const bridgeStart=(await state(page)).position;
                await page.keyboard.down('w');await pause(700);await page.keyboard.up('w');
                const bridgeEnd=(await state(page)).position;
                assert.ok(Math.hypot(bridgeEnd[0]-bridgeStart[0],bridgeEnd[2]-bridgeStart[2])>.45);
                assert.ok(bridgeEnd[1]>.6);
                record.bridge={from:bridgeStart,to:bridgeEnd};
                if(device==='phone'){
                   const start=(await state(page)).yaw;
                   const cdp=await page.context().newCDPSession(page);
                   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:540,y:192}]});
                   for(const x of [570,601,635]){
                      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:192}]});
                   }
                   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
                   await cdp.detach();
                   record.touchYawChange=Math.abs((await state(page)).yaw-start);
                   assert.ok(record.touchYawChange>.05);
                   if(!quick){
                      await page.evaluate(()=>document.body.classList.remove('waterQA'));
                      await screenshot(page,'phone-touch-bridge.png');
                      await page.evaluate(()=>document.body.classList.add('waterQA'));
                   }
                }else{
                   await pose(page,{...scenes[0],to:[-113,11.2,.331]},false);
                   await page.mouse.click(499,270);
                   record.picked=await page.locator('#info strong').textContent();
                   assert.match(record.picked,/双池曲溪/);
                }
                await pose(page,scenes[0],false);
                await visible(page,'garden');
                await page.evaluate(()=>document.getElementById('paint').click());
                assert.equal((await state(page)).colored,false);
                record.white=await noWater(page);
                await page.evaluate(()=>document.getElementById('paint').click());
                await visible(page,'garden');
                await page.evaluate(()=>document.getElementById('trees').click());
                await pause(430);
                assert.equal((await state(page)).trees,false);
                await page.evaluate(()=>document.getElementById('trees').click());
                await page.evaluate(()=>location.hash='section');
                await page.waitForFunction(()=>waterQA.state().section);
                record.section=await noWater(page);
                await pose(page,scenes[0],false);
                await visible(page,'garden');
                record.background=await backgroundCheck(page);
                await visible(page,'garden');
                record.afterBackground=await sample(page,500);
                assert.ok(record.afterBackground.requests>0);
                await pose(page,routeAway,false);
                record.left=await noWater(page);
                if(!quick&&device==='desktop'){
                   await pose(page,{from:[-100,5,45],to:[-100,10.8,.331],fov:43},false);
                   await screenshot(page,'garden-overview.png');
                   await page.evaluate(()=>waterQA.overview());
                   await screenshot(page,'campus-overview.png');
                }
             }
             if(!quick){
                await pose(page,routeAway,false);
                await page.evaluate(shots=>waterQA.runRoute(shots,5500),scenes);
                await page.evaluate(()=>waterQA.takeStats());
                const duration=20000;
                const data=await page.evaluate(({shots,duration})=>waterQA.runRoute(shots,duration),{shots:scenes,duration});
                record[name]=summary(data,duration);
                record[name].byScene=Object.fromEntries(scenes.map(s=>[s.id,summary({
                   draws:data.draws.filter(d=>d[3]===s.id),requests:0,mirrors:0,
                   reflections:data.reflections.filter(r=>r.segment===s.id)
                },duration/scenes.length)]));
                record.engine=await state(page);
                console.log(device,name,record[name]);
             }
          }finally{await page.context().close()}
       }
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,quick?'quick.json':'results.json'),JSON.stringify(report,null,2));
    console.log('PASS water scene verification');
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
