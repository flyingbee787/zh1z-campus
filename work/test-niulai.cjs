// Run with node work/test-niulai.cjs. No running room or campus map required.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path');
const src=require('esbuild').buildSync({
 stdin:{contents:`
   import * as T from 'three';
   import {createAvatar,createCharacter} from './characters.js';
   import {pitchCrowd} from './pitch-crowd.js';
   window.testApi={T,createAvatar,createCharacter,pitchCrowd};
 `,resolveDir:path.resolve('src')},
 nodePaths:[path.resolve('work/node_modules')],bundle:true,write:false
}).outputFiles[0].text;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
    const p=await b.newPage();
    await p.addScriptTag({content:src});
    const result=await p.evaluate(()=>{
       const {T,createAvatar,createCharacter,pitchCrowd}=testApi;
       const ok=(v,msg)=>{if(!v)throw Error(msg)};
       const a=createAvatar(),hat=new T.Group();
       a.root.getObjectByName('HatMount').add(hat);
       const ride={time:1,speed:1,bank:.21,pitch:-.1};
       for(const id of ['niulai','frog','niulai']){
          a.setAppearance(id,0xff813b,'track');a.light(true);
          a.pose(0,0,0,true,0,0,0,-1,null,ride);
          const broom=a.root.getObjectByName('金穗扫帚');
          ok(broom?.visible&&hat===a.root.getObjectById(hat.id),'switching during flight');
          a.pose(0,0,0,false,0,0,0,1.3);
          ok(!broom.visible,'broom still visible on foot');
       }
       const scene=new T.Scene(),crowd=pitchCrowd(scene);
       crowd.start(1/60);
       for(const character of ['niulai','frog'])for(const kit of [0,8,9])for(const riding of [true,false]){
          crowd.add({character,kit,riding,air:riding,smooth:new T.Vector3(),facing:0,color:1,step:0,stride:0},false)
       }
       crowd.finish();
       for(const m of scene.children){
          m.geometry.computeBoundingBox();
          const size=m.geometry.boundingBox.getSize(new T.Vector3());
          ok(size.y>0&&Number.isFinite(size.z),'invalid pose');
       }
       let triangles=0;
       createCharacter('niulai',true).root.traverseVisible(m=>{
          if(m.isMesh)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
       });
       return {batches:scene.children.length,triangles}
    });
    assert.equal(result.batches,12);
    console.log('PASS character switching, hats, dismount and distant uniforms',result)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
