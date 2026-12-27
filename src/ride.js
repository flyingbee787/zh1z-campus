import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeBroom} from './broom.js';
import profile from './player.json';
const files=typeof campusBirdFiles==='undefined'?{}:campusBirdFiles;

const levels={low:{},mid:{}};
const scale=1.44,offset=new T.Vector3(0,.258-.78*scale,.068*scale);
const lowPower=(globalThis.navigator?.deviceMemory||8)<=4||(globalThis.navigator?.hardwareConcurrency||8)<=4;
const shared=new WeakSet();
export const sharedMount=node=>shared.has(node.geometry);
export const levelFor=fast=>fast||lowPower?'low':'mid';
let seat;
function saddle(){
 const parts=[];
 function add(g,color){
    const attr=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3),c=new T.Color(color);
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b);
    g.setAttribute('color',attr);parts.push(g)
 }
 function pad(y,z,w,h,d,color){
    add(new T.SphereGeometry(1,16,8).scale(w,h,d).translate(0,y,z),color)
 }
 pad(.718,-.063,.143,.052,.183,0x733322);
 pad(.739,-.065,.144,.037,.18,0xf8b44d);
 pad(.754,-.063,.141,.033,.176,0x193854);
 pad(.766,-.185,.119,.046,.055,0x873831);
 const rail=new T.CatmullRomCurve3([[-.1,.72,.064],[-.105,.865,.123],[0,.883,.134],[.105,.865,.123],[.1,.72,.064]].map(v=>new T.Vector3(...v)));
 add(new T.TubeGeometry(rail,18,.011,7,false),0xf7b744);
 const g=mergeGeometries(parts);
 shared.add(g);
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.57,emissive:0x23160c}));
 mesh.name='金边鞍座';return mesh
}
async function load(level){
 const response=await fetch(files[level],{signal:AbortSignal.timeout?.(15000)});
 if(!response.ok)throw Error('HTTP '+response.status);
 const glb=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
 const clip=T.AnimationClip.findByName(glb.animations,'Wingbeat');
 if(!clip)throw Error('缺少拍翼动作');
 const materials=new Set();
 glb.scene.traverse(o=>{
    if(!o.isMesh)return;
    shared.add(o.geometry);o.frustumCulled=false;
    const m=o.material;
    materials.add(m);m.emissiveMap=m.map;
    if(level==='mid')m.map.anisotropy=4
 });
 seat??=saddle();
 return {model:glb.scene,clip,materials}
}
// One download per quality. Never attach an object from an async callback:
// the rider may already have left or changed their outfit.
function asset(level,night){
 let state=levels[level];
 if(!state.data&&!state.promise&&performance.now()>=(state.retry||0)){
    state.promise=load(level).then(data=>{state.data=data}).catch(e=>{
       console.warn('孔雀加载失败，暂用扫帚',level,e);
       state.retry=performance.now()+30000
    }).finally(()=>state.promise=null)
 }
 if(!state.data&&level==='mid'&&state.retry)return asset('low',night);
 if(state.data&&state.night!==night){
    state.night=night;
    for(const m of state.data.materials)m.emissive.setScalar(night?.32:.075)
 }
 return state.data
}
function instance(data){
 const root=clone(data.model),mixer=new T.AnimationMixer(root);
 root.name='蓝孔雀';root.add(seat.clone());
 mixer.clipAction(data.clip).play();
 return {root,mixer,data}
}
export function mountController(parent,compact,broomZ=0){
 let broom,bird,previous=0,phase=0;
 return ride=>{
    const wanted=ride?.mount==='peacock';
    if(ride?.bake&&wanted)return true;
    const data=wanted&&asset(compact?'low':ride.level,ride.night);
    if(!compact&&ride&&typeof document!=='undefined'){
       const status=wanted&&!data?(levels[ride.level].retry&&levels.low.retry?'孔雀加载失败，暂用扫帚':'正在准备孔雀…'):'';
       const hint=document.getElementById('rideKeys');
       if(hint&&hint.dataset.status!==status){
          hint.dataset.status=status;hint.textContent=status||'空格上升 · E 下降 · Shift 加速'
       }
    }
    if(broom)broom.visible=!!ride&&!data;
    if(bird)bird.root.visible=!!data;
    if(!ride){previous=0;return false}
    const {time,speed}=ride;
    const bob=.015*Math.sin(time*3.1);
    if(!data){
       if(!broom){broom=makeBroom(compact);parent.add(broom)}
       broom.position.set(0,bob,broomZ);broom.animate?.(time,speed);
       return false
    }
    if(data!==bird?.data){
       if(bird){
          parent.remove(bird.root);
          bird.root.traverse(o=>o.skeleton?.dispose())
       }
       bird=instance(data);bird.root.scale.setScalar(scale);parent.add(bird.root)
    }
    if(!previous||time-previous>.5)phase=time%data.clip.duration;
    else phase=(phase+Math.max(0,time-previous)*(.85+.53*speed))%data.clip.duration;
    previous=time;
    bird.mixer.setTime(phase);
    bird.root.position.copy(offset);bird.root.position.y+=bob;
    return true
 }
}

// Distant football riders share one animated low-detail skeleton, including
// the train. The two skinned parts and the saddle are separate instanced draws.
export function distantBirds(scene){
 const parts=[],pose=new T.Object3D(),matrix=new T.Matrix4();
 let bird,count=0;
 function start(){count=0}
 function add(p,night){
    const data=asset('low',night);
    if(!data)return false;
    if(!bird){
       bird=instance(data);
       bird.root.updateMatrixWorld(true);
       bird.root.traverse(o=>{
          if(!o.isMesh)return;
          const batch=new T.InstancedMesh(o.geometry,o.material,72);
          batch.name='球场远景 · 蓝孔雀';batch.frustumCulled=false;
          batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
          if(o.isSkinnedMesh){
             batch.isSkinnedMesh=true;
             batch.skeleton=o.skeleton;batch.bindMatrix=o.bindMatrix;batch.bindMatrixInverse=o.bindMatrixInverse
          }
          scene.add(batch);parts.push({batch,source:o})
       })
    }
    if(count===0){
       bird.mixer.setTime(performance.now()/1000%data.clip.duration);
       bird.root.updateMatrixWorld(true)
    }
    pose.rotation.y=p.facing;pose.scale.setScalar(profile.height*scale);
    pose.position.copy(offset).multiplyScalar(profile.height).applyQuaternion(pose.quaternion).add(p.smooth);
    pose.updateMatrix();
    for(const {batch,source} of parts)batch.setMatrixAt(count,matrix.multiplyMatrices(pose.matrix,source.matrixWorld));
    count++;return true
 }
 function finish(){
    for(const {batch} of parts){
       batch.count=count;batch.visible=count>0;
       if(count)batch.instanceMatrix.needsUpdate=true
    }
 }
 return {start,add,finish,hide(){start();finish()}}
}
