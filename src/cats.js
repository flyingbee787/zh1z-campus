// Cosmetic actors only. World metres, Y up, nose along local +Z.
// The paths and the animated tabby are shared with the Godot client.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {bytes} from './preview-mesh.js';

const assets=typeof campusCats==='undefined'?null:campusCats;
export const catStops=assets?.routes||{};
const vec=p=>new T.Vector3(...p);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const shortest=t=>Math.atan2(Math.sin(t),Math.cos(t));
const stride=.328,period=.64,advance=.246;
const ease=t=>t*t*(3-2*t);

// A leg ends at a junction. Prefer unexplored edges, never turn straight
// back unless it's a dead end. Variation is local and independent per cat.
export class CatPath{
 constructor(route,random=Math.random){
    this.route=route;this.rng=random;this.queue=[];this.previous=-1;this.node=0;
    this.points=route.points.map(vec);this.history=[];this.visits=0;
    const p=this.points[0],q=this.points[route.first];
    this.yaw=heading(p,q);
    if(route.initial==='Sit'){
       this.pose('Sit',p,this.yaw,4);
       this.pose('SitToWalk',p,this.yaw,2.07);
       this.start=p.clone().lerp(q,advance/p.distanceTo(q))
    }else this.pose('Stand',p,this.yaw,1.65);
    this.time=0
 }
 pose(clip,p,yaw,duration,extra={}){
    this.queue.push({clip,p,yaw,duration,...extra})
 }
 turn(p,yaw,hold){
    const angle=shortest(yaw-this.yaw);
    if(hold||Math.abs(angle)>.08)
       this.pose('Stand',p,this.yaw,hold+.14+Math.abs(angle)*.29,{angle,hold});
    this.yaw=yaw
 }
 walk(a,b,bend,heights,rest,hold=0){
    const distance=a.distanceTo(b),dir=heading(a,b);
    // Leave room on the final tangent for two root-motion transitions.
    const offset=rest?advance*2:0, end=b.clone().lerp(a,offset/distance);
    if(rest)end.y=b.y;
    const length=distance-offset;
    const arc=Math.atan2(4*bend,length);
    this.turn(a,dir-arc,hold);
    const span=length*(1+8*bend*bend/(3*length*length));
    const duration=span/(this.route.speed*(.87+.31*this.rng()));
    const cycles=Math.max(1,Math.round(span/stride));
    this.pose('Walk',a,dir,duration,{end,bend,heights,cycles,length});
    this.yaw=dir+arc;
    if(rest){
       this.pose('WalkToSit',end,dir,2.07);
       const seat=end.clone().lerp(b,.5);
       this.pose('Sit',seat,dir,4*(1+Math.floor(this.rng()*3)));
       this.pose('SitToWalk',seat,dir,2.07);this.yaw=dir
    }
 }
 table(){
    const {edge,height,inset}=this.route.table;
    const takeoff=this.points[this.node],X=Math.PI/2;
    const top=x=>new T.Vector3(edge+x,height,takeoff.z);
    // The baked leap already moves Root. Only rebase the wrapper on landing.
    this.turn(takeoff,X,.52);
    this.pose('JumpUp',takeoff,X,1.663058);
    this.walk(top(.294),top(inset),0,[],true,.45);
    this.walk(top(inset),top(.187),0,[],false,1.2);
    this.pose('JumpDown',top(.187),-X,1.734001);
    this.start=takeoff.clone();this.start.x=edge-.57403
 }
 choose(){
    const r=this.route,choices=[];
    for(const [a,b,bend,h] of r.edges){
       if(a!==this.node&&b!==this.node)continue;
       const forward=a===this.node,to=forward?b:a;
       const angle=heading(this.points[this.node],this.points[to]);
       const weight=(this.history.includes(to) ? .24 : 1)*(1+.36*Math.cos(angle-this.yaw));
       choices.push({to,bend:forward?bend:-bend,h:forward?h:h.slice().reverse(),weight})
    }
    if(!this.visits)return choices.find(e=>e.to===r.first);
    const options=choices.length===1?choices:choices.filter(e=>e.to!==this.previous);
    let pick=this.rng()*options.reduce((sum,e)=>sum+e.weight,0);
    return options.find(e=>(pick-=e.weight)<=0)||options.at(-1)
 }
 plan(){
    if(this.node===this.route.table?.node)this.table();
    const {to,bend,h}=this.choose(),r=this.route;
    const rest=r.rest.includes(to)&&this.rng()<r.pause+.29;
    const hold=this.visits&&this.rng()<r.pause ? .85+this.rng()*2.9 : 0;
    const a=this.start||this.points[this.node];
    this.walk(a,this.points[to],bend,h,rest,hold);
    this.start=null;this.previous=this.node;this.history.push(this.node);
    if(this.history.length>3)this.history.shift();
    this.node=to;this.visits++
 }
 sample(dt,out){
    this.time+=dt;
    while(this.time>=this.queue[0].duration){
       this.time-=this.queue.shift().duration;
       if(!this.queue.length)this.plan()
    }
    const s=this.queue[0],u=this.time/s.duration;
    out.position.copy(s.p);let yaw=s.yaw;
    if(s.clip==='Walk'){
       const side=s.bend*4*u*(1-u);
       out.position.lerp(s.end,u);
       out.position.x-=Math.cos(yaw)*side;out.position.z+=Math.sin(yaw)*side;
       if(s.heights.length){
          const t=u*(s.heights.length-1),k=Math.floor(t);
          out.position.y=T.MathUtils.lerp(s.heights[k],s.heights[k+1],t-k)
       }
       yaw-=Math.atan2(s.bend*4*(1-2*u),s.length)
    }else if(s.angle)yaw+=s.angle*ease(Math.max(0,(this.time-s.hold)/(s.duration-s.hold)));
    out.rotation.y=yaw;
    return {clip:s.clip,t:s.clip==='Walk'?u*s.cycles*period:this.time}
 }
}

function shadowGeometry(){
 const plane=new T.PlaneGeometry(.32,.55);
 plane.rotateX(-Math.PI/2);
 return plane
}
export function campusCatsView(scene,refresh){
 const animals=Object.values(catStops).map(r=>({path:new CatPath(r),centre:vec(r.points[0])}));
 let data,loading=false,retry=0,previous=0;
 const view=new T.Frustum(),pv=new T.Matrix4(),bubble=new T.Sphere(new T.Vector3(),.75);
 async function load(){
    loading=true;
    try{
       let raw;
       if(assets.url){
          const res=await fetch(assets.url,{signal:AbortSignal.timeout?.(18000)});
          if(!res.ok)throw Error('HTTP '+res.status);
          raw=await res.arrayBuffer()
       }else raw=bytes(assets.base64).buffer;
       const gltf=await new GLTFLoader().parseAsync(raw,'');
       const materials=new Set();
       gltf.scene.traverse(n=>{
          if(!n.isMesh)return;
          n.frustumCulled=false;n.receiveShadow=true;
          n.material.emissiveMap=n.material.map;materials.add(n.material)
       });
       data={gltf,materials,plane:shadowGeometry()};
       refresh(false)
    }catch(err){console.warn('校园猫资源加载失败',err);retry=performance.now()+15000}
    finally{loading=false}
 }
 function create(cat){
    const root=new T.Group(),body=clone(data.gltf.scene);
    const shade=new T.Mesh(data.plane,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{alpha:{value:.42}},
      vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;uniform float alpha;void main(){float f=max(0.,1.-dot(q,q));gl_FragColor=vec4(.025,.016,.01,alpha*f*f);}'
    }));
    root.name=cat.path.route.label;root.add(body,shade);scene.add(root);
    const mixer=new T.AnimationMixer(body);
    const clips=new Map(data.gltf.animations.map(c=>[c.name,mixer.clipAction(c)]));
    Object.assign(cat,{root,body,shade,mixer,clips,bone:body.getObjectByName('Root'),
        head:body.getObjectByName('Head'),baseHead:new T.Quaternion(),baseY:0,
        at:new T.Vector3(),blend:0})
 }
 function update(camera,night,hide){
    const now=performance.now(),dt=Math.min(.10,(now-previous)*.001);previous=now;
    let moving=false;
    view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const cat of animals){
       const near=!hide&&(cat.pet||camera.position.distanceToSquared(cat.centre)<34*34);
       if(!near){if(cat.root)cat.root.visible=false;continue}
       if(!data){if(!loading&&now>retry)load();continue}
       if(!cat.root)create(cat);
       cat.root.visible=true;
       // Mixer tracks can skip writing unchanged bone values on a paused frame.
       // Undo the previous procedural offset before sampling the next one.
       if(cat.nuzzling){
          cat.head.quaternion.copy(cat.baseHead);
          cat.head.position.y=cat.baseY;
          cat.nuzzling=false
       }
       const held=cat.pet;
       const {clip,t}=cat.path.sample(held||cat.waitUntil>now?0:dt,cat.root);
       cat.clip=clip;
       const action=cat.clips.get(clip);
       if(cat.active!==action){
          cat.active?.stop();cat.active=action;
          action.reset().setLoop(T.LoopOnce,1).play();action.clampWhenFinished=true
       }
       action.time=(clip==='Walk'||clip==='Sit'||clip==='Stand')?t%action.getClip().duration:t;
       // Pause the route clock but keep the animal breathing. Blend a
       // walking cat into its standing pose while the player pets it.
       if(clip==='Walk'){
          const stand=cat.clips.get('Stand');
          cat.blend=T.MathUtils.clamp(cat.blend+(held?1:-1)*dt*5,0,1);
          if(cat.blend){
             stand.play();stand.time=now*.001%stand.getClip().duration;
             stand.setEffectiveWeight(cat.blend)
          }else if(stand.isRunning())stand.stop();
          action.setEffectiveWeight(1-cat.blend)
       }else{
          if(cat.blend&&clip!=='Stand')cat.clips.get('Stand').stop();
          cat.blend=0;action.setEffectiveWeight(1)
       }
       if(held&&(clip==='Sit'||clip==='Stand'))action.time=(t+.45*held.age)%action.getClip().duration;
       cat.mixer.update(0);
       if(held?.reach){
          cat.baseHead.copy(cat.head.quaternion);
          cat.baseY=cat.head.position.y;
          cat.nuzzling=true;
          const f=held.reach;
          cat.head.rotation.x-=f*(.19+.08*held.wave);
          cat.head.rotation.z+=f*.13*held.wave;
          cat.head.position.y+=f*(.012+.006*held.wave)
       }
       // Schedule idle repaints only for on-screen cats; never keep an
       // otherwise still campus repainting for an actor behind the camera.
       cat.root.updateMatrixWorld(true);
       cat.head.getWorldPosition(cat.at);
       cat.bone.getWorldPosition(bubble.center);bubble.center.y+=.16;
       moving ||= view.intersectsSphere(bubble);
       const z=cat.bone.position.z,up=clip==='JumpUp',down=clip==='JumpDown';
       const onDesk=up&&z>.469235||down&&z<.187;
       const y=onDesk?(up ? .767 : 0):(down?-.767:0);
       cat.shade.position.set(0,y+.009,z);
       cat.shade.material.uniforms.alpha.value=.43/(1+Math.abs(cat.bone.position.y-y)*8)
    }
    if(data&&data.night!==night){
       data.night=night;
       for(const m of data.materials)m.emissive.setScalar(night ? .245 : .038)
    }
    return moving
 }
 // The shortcuts show the current animal without restarting its routine.
 update.position=id=>{
    const cat=animals.find(c=>c.path.route===catStops[id]);
    return cat.root?cat.bone.getWorldPosition(new T.Vector3()):cat.centre
 };
 const line=new T.Vector3(),start=new T.Vector3();
 update.nearby=player=>{
    const p=player.motor.position;
    for(const cat of animals){
       if(!cat.root?.visible||cat.clip.startsWith('Jump'))continue;
       const h=cat.at;
       if(h.y-p.y<-.04||h.y-p.y>.5||Math.hypot(h.x-p.x,h.z-p.z)>2)continue;
       start.set(p.x,p.y+.54,p.z);
       line.subVectors(h,start);
       const d=line.length();
       if(player.world.distance(start,line.normalize(),d)>=d-.045)return cat
    }
    return null
 };
 // Leave time for the user to try the direct link before wandering off.
 update.wait=id=>{
    const cat=animals.find(c=>c.path.route===catStops[id]);
    cat.waitUntil=performance.now()+15000
 };
 return update
}
