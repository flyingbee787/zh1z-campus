import * as T from 'three';
import art from '../assets/pond/whale.webp';
import startle from '../assets/pond/startle.wav';
import answer from '../assets/pond/answer.wav';

const ease=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const up=new T.Vector3(0,1,0);

// Decode only on a real interaction. Scheduling the answer at the second
// gesture also works on phones that reject playback from a timer.
function voice(){
 let audio,source,serial=0;
 const decoded=new Map();
 function stop(){
    serial++;
    if(source){source.stop();source.disconnect();source=null}
 }
 async function say(bytes,delay){
    stop();
    const id=serial;
    try{
       audio??=new (window.AudioContext||window.webkitAudioContext)();
       const when=audio.currentTime+delay;
       if(audio.state!=='running')await audio.resume();
       if(!decoded.has(bytes))decoded.set(bytes,audio.decodeAudioData(bytes.slice().buffer));
       const buffer=await decoded.get(bytes);
       if(id!==serial)return;
       source=audio.createBufferSource();source.buffer=buffer;
       source.connect(audio.destination);
       source.start(Math.max(when,audio.currentTime))
    }catch(error){decoded.delete(bytes);console.warn('耕读园语音',error)}
 }
 return {say,stop}
}

function effects(scene,refresh){
 const group=new T.Group();
 group.name='耕读园 · 蓝色大肥鱼';group.visible=false;scene.add(group);
 const map=new T.TextureLoader().load(art,()=>refresh(false));
 map.colorSpace=T.SRGBColorSpace;
 const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,alphaTest:.025,
    depthWrite:false,toneMapped:false,fog:false}));
 // Anchor at the headband, so a change of lens or zoom never breaks contact.
 sprite.center.set(.48,.91);
 group.add(sprite);
 const ring=new T.RingGeometry(.963,1,48);
 const rings=[0,1].map(()=>{
    const r=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xd9faff,side:T.DoubleSide,
       transparent:true,depthWrite:false,toneMapped:false}));
    r.rotation.x=-Math.PI/2;group.add(r);return r
 });
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,7,5),
    new T.MeshBasicMaterial({color:0xb9f3ff,transparent:true,depthWrite:false,toneMapped:false}),22);
 drops.frustumCulled=false;group.add(drops);
 const drop=new T.Object3D();
 function splash(x,y,z,t){
    rings.forEach((r,i)=>{
       const age=(t-i*.18)/1.07;
       r.visible=age>=0&&age<1;
       if(!r.visible)return;
       r.position.set(x,y+.028,z);
       r.scale.setScalar(.18+1.02*age);
       r.material.opacity=.84*(1-age)**1.45
    });
    drops.visible=t>=0&&t<.78;
    if(!drops.visible)return;
    drops.material.opacity=.93*(1-ease(t,.42,.76));
    for(let i=0;i<drops.count;i++){
       const a=i*2.4,r=.16+t*(.6+(i%5)*.32);
       const h=(2.6+(i%7)*.46)*t-7.2*t*t;
       const size=h<0?0:.023+(i%4)*.005;
       drop.position.set(x+Math.cos(a)*r,y+h,z+Math.sin(a)*r);
       drop.scale.set(size,1.58*size,size);drop.rotation.z=-Math.cos(a)*.52;
       drop.updateMatrix();drops.setMatrixAt(i,drop.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
 }
 return {group,sprite,splash}
}

export function pondEncounter(scene,refresh){
 const sound=voice(),ray=new T.Raycaster(),hits=[],base=new T.Vector3(),screen=new T.Vector3();
 const caption=document.createElement('div');
 caption.id='pondVoice';caption.hidden=true;caption.setAttribute('role','status');document.body.append(caption);
 const origin=new T.Vector3(),at=new T.Vector3(),checked=new T.Vector3(NaN,NaN,NaN);
 let fx,water,clear=false,over=false,phase='',since=0,pose=null,reply='',locked=false;
 // This probe contains only the upward faces of the two actual pools and
 // the stream. Water quality and reflection culling do not affect raycasting.
 function clearWater(p,world){
    const {bounds:b,height:y,probe}=water;
    if(p.x<b.min.x||p.x>b.max.x||p.z<b.min.z||p.z>b.max.z||p.y<y-.17)return false;
    ray.ray.origin.set(p.x,y+1,p.z);ray.ray.direction.set(0,-1,0);
    hits.length=0;
    ray.intersectObject(probe,false,hits);
    if(!hits.length)return false;
    // Exclude the arch bridge, its railings and shoreline rocks.
    base.set(p.x,y+.065,p.z);
    const span=Math.max(1.65,p.y-y+.15);
    return world.distance(base,up,span)>=span
 }
 function reset(){
    over=false;phase='';pose=null;locked=false;
    if(fx)fx.group.visible=false;
    caption.hidden=true;reply='';sound.stop()
 }
 function interact(player,fly){
    const p=player.motor.position;
    if(!over||phase&&phase!=='wait')return;
    // Cancel residual flight inertia at the moment the player taps.
    Object.assign(player.m,{dx:0,dz:0,vy:0,lift:0,flightSpeed:0});
    locked=true;
    since=performance.now();
    if(!phase){
       origin.copy(p);
       const facing=fly.rotation.y+Math.PI;
       const radius=player.m.riding?1.75:1.24;
       // Leave the centre of the view clear of the avatar and the mount.
       const spread=T.MathUtils.clamp(fly.aspect*1.23,.33,1.09);
       const angles=player.first?[0,-.4,.4]:[-spread,spread,-spread*.6,spread*.6,0];
       find:for(const distance of [radius,.76,.36,0]){
          for(const offset of [...angles,-1.6,1.6,-2.35,2.35,Math.PI]){
             const yaw=facing+offset;
             at.set(p.x+Math.sin(yaw)*distance,p.y,p.z+Math.cos(yaw)*distance);
             if(clearWater(at,player.world))break find
          }
       }
       phase='jump';fx.group.visible=true;
       sound.say(startle,0)
    }else{
       const direction=Math.atan2(at.x-p.x,at.z-p.z);
       const side=Math.sin(fly.rotation.y-direction)>=0?1:-1;
       // Swim round to the free hand instead of passing behind the avatar
       // when the screen is narrow or the player has turned to look at her.
       const angle=fly.rotation.y+Math.PI+side*1.34;
       pose={fish:true,angle,side,yaw:angle-side*.54,reach:0,wave:0,head:fx.sprite.position};
       phase='pat';sound.say(answer,.93)
    }
    refresh(false)
 }
 function update(player,surface,photographing){
    water=surface;
    const p=player?.motor.position;
    if(p&&water&&!checked.equals(p)){
       checked.copy(p);clear=clearWater(p,player.world)
    }
    if(!p||!water||document.hidden||!clear){
       if(phase)reset();
       over=false;return
    }
    over=true;
    fx??=effects(scene,refresh);
    if(!phase)return;
    if(origin.distanceToSquared(p)>7.3){reset();over=true;return}
    const now=performance.now(),age=(now-since)/1000,y=water.height;
    const {sprite,splash}=fx;
    const mounted=player.m.riding;
    const size=mounted?1.74:1.27;
    const height=at.y+(player.first?1.93:mounted?1.56:1.19);
    const bob=.043*Math.sin(age*3.4);
    const head=sprite.position;
    head.set(at.x,height+bob,at.z);
    let spray=9;
    reply='';
    if(phase==='jump'){
       const t=Math.min(age/.54,1);
       head.y=mix(y-.19,height,1-(1-t)**2)+.39*Math.sin(Math.PI*t)+bob*t;
       spray=age;
       if(age<.92)reply='呜啊！';
       if(age>=1.02){phase='wait';locked=false}
    }else if(phase==='wait'){
       spray=age
    }else if(phase==='pat'){
       const lean=ease(age,.04,.54)*(1-ease(age,1.53,2.03));
       const wave=Math.sin((age-.53)*Math.PI*4);
       const reach=player.character==='niulai'?.485:.562;
       const dx=Math.sin(pose.angle),dz=Math.cos(pose.angle);
       head.x=mix(at.x,p.x+dx*reach,lean);
       head.z=mix(at.z,p.z+dz*reach,lean);
       head.y=mix(height+bob,p.y+.878+(mounted?.04:0)-.038*wave,lean);
       pose.wave=wave;pose.reach=lean;
       if(age>=.93&&age<3.13)reply='压力一只蓝色大肥鱼？';
       locked=age<2.04;
       if(age>3.13){
          const t=ease(age,3.13,3.72);
          head.y=mix(height,y-.31,t)+.17*Math.sin((age-3.13)*10)*(1-t);
          spray=age-3.51
       }
       if(age>=4.27){reset();over=true;return}
    }
    const visible=phase!=='pat'||age<3.72;
    sprite.visible=visible;
    const scale=size*(1-(pose?.reach||0)*(mounted?.24:.09));
    sprite.scale.set(scale*656/844,scale,1);
    sprite.material.rotation=pose?.reach?-.055*pose.wave:.028*Math.sin(age*3);
    sprite.material.opacity=ease(head.y-y,-.16,.24);
    splash(at.x,y,at.z,spray);
    if(photographing)reply=''
 }
 function feedback(camera){
    if(!reply){caption.hidden=true;return}
    screen.copy(fx.sprite.position);screen.y+=fx.sprite.scale.y*.125+.43*(pose?.reach||0);screen.project(camera);
    if(caption.textContent!==reply)caption.textContent=reply;
    caption.hidden=Math.abs(screen.z)>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1;
    const cap=reply.length>4?98:43;
    caption.style.left='clamp('+cap+'px,'+(screen.x+1)*50+'%,calc(100% - '+cap+'px))';caption.style.top=(1-screen.y)*50+'%'
 }
 return {update,interact,feedback,reset,
    get active(){return !!phase},
    get locked(){return locked},
    get pose(){return locked?pose:null},
    get action(){return !over?null:phase==='wait'?'pat':phase?'busy':'summon'}}
}
