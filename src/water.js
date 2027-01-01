import {mirrorWarmup} from './mirror-warmup.js';
// Adapted from flyingbee787, zh1z-campus PR #5.
import * as T from 'three';
import {waterMaterial,waveTexture} from './water-shader.js';

// Heights and areas are in world metres. The area check also distinguishes
// the surface from small horizontal details in the same primitive.
const sites=new Map([
 {id:'garden',kind:1,node:'耕读园 · 双池曲溪与沿岸步道',material:'Pond',height:.331,area:[460,500],range:68,reflection:43},
 {id:'pool',kind:2,node:'笃行楼 · 游泳馆 · 八泳道与钢桁架',material:'PoolBlue',height:.301,area:[980,1020],range:57,reflection:37},
 {id:'basin',kind:3,node:'孔雀园 · 砂地、木屋、栖木与饮水盆',material:'Pool',height:.500,area:[.37,.44],range:6.5},
 {id:'marks',node:'耕读园 · 锦鲤与水纹',material:'JadeLight',height:.346,area:[.45,.51]}
].map(site=>[site.material,site]));
const normalizedName=name=>name.replace(/[\s_]+/g,'');
const borderMatrix=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);

function topTriangles(mesh,site){
 const {index,attributes:{position}}=mesh.geometry;
 if(!index)return null;
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),ab=a.clone(),ac=a.clone();
 const bounds=new T.Box3(),top=[];
 let area=0;
 for(let i=0;i<index.count;i+=3){
    const ia=index.getX(i),ib=index.getX(i+1),ic=index.getX(i+2);
    a.fromBufferAttribute(position,ia).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(position,ib).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(position,ic).applyMatrix4(mesh.matrixWorld);
    if(Math.max(Math.abs(a.y-site.height),Math.abs(b.y-site.height),Math.abs(c.y-site.height))>.001)continue;
    ab.subVectors(b,a).cross(ac.subVectors(c,a));
    if(ab.y<=0||ab.y<.999*ab.length())continue;
    top.push(ia,ib,ic);area+=ab.y*.5;
    bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
 }
 if(area<site.area[0]||area>site.area[1])return null;
 return {top,bounds,area}
}

export function campusWater(renderer,scene,coarse){
 const gl=renderer.getContext(),entries=[],registered=new Map(),marks=[];
 const uniforms={waterTime:{value:0},waterActive:{value:true},waterNight:{value:false},
   waterOrthoDistance:{value:0},waterWaves:{value:null},waterReflection:{value:null},
   waterReflectionMatrix:{value:new T.Matrix4()},waterPreviousReflection:{value:null},
   waterPreviousMatrix:{value:new T.Matrix4()},waterHasPreviousReflection:{value:false},
   waterReflectionMix:{value:1}};
 const start=performance.now();
 const probeMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
 let version=0,enabled=false,reflectionFailed=false,needsRecovery=false;
 let lastMotion=-Infinity,cached,previous;
 const prevView=new T.Matrix4(),prevProjection=new T.Matrix4();

 function register(mesh){
    if(!mesh.isMesh||!mesh.material?.isMeshStandardMaterial)return;
    const site=sites.get(mesh.material.name);
    if(!site)return;
    const name=normalizedName(mesh.parent.userData.name??mesh.parent.name);
    if(normalizedName(site.node)!==name)return;
    const surface=topTriangles(mesh,site);
    if(!surface){
       console.warn('水面顶面与地图登记不符',site.node,site.material);
       return
    }
    if(site.id==='marks'){
       if(surface.top.length!==mesh.geometry.index.count||mesh.parent.userData.collision!=='visual-only')return;
       registered.set(mesh,null);return
    }
    const center=surface.bounds.getCenter(new T.Vector3());
    const entry={...site,mesh,center,bounds:surface.bounds,area:surface.area,sampled:-1,
       eligible:false,visible:false,pending:false,uniforms:{
          waterY:{value:site.height},waterCenter:{value:new T.Vector2(center.x,center.z)},
          waterRange:{value:site.range},waterHasReflection:{value:false},waterReflectionWeight:{value:1}
       }};
    // Probe the real top triangles after the opaque pass. Identical local
    // positions keep their depth equal to the terrain pass at large coordinates.
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',mesh.geometry.attributes.position);geometry.setIndex(surface.top);
    const probe=new T.Mesh(geometry,probeMaterial);
    probe.name='Water visibility '+site.id;
    probe.matrixAutoUpdate=probe.matrixWorldAutoUpdate=false;
    probe.matrixWorld.copy(mesh.matrixWorld);
    probe.frustumCulled=false;probe.visible=false;probe.renderOrder=35000;
    probe.onBeforeRender=()=>{
       entry.query??=gl.createQuery();
       entry.sampled=version;
       if(entry.query){
          gl.beginQuery(gl.ANY_SAMPLES_PASSED,entry.query);
          entry.pending=true
       }
    };
    probe.onAfterRender=()=>{
       if(entry.pending)gl.endQuery(gl.ANY_SAMPLES_PASSED);
       probe.visible=false
    };
    entry.probe=probe;scene.add(probe);
    entries.push(entry);registered.set(mesh,entry)
 }

 function refreshMarks(){
    const dynamic=uniforms.waterActive.value&&entries.some(e=>e.id==='garden'&&e.material&&!e.failed);
    for(const mark of marks){
       mark.material.colorWrite=mark.material.depthWrite=mark.mesh.castShadow=!dynamic;
    }
 }

 function finish(mesh,material){
    if(!registered.has(mesh))return;
    const entry=registered.get(mesh);
    if(!entry){marks.push({mesh,material});return}
    try{
       uniforms.waterWaves.value??=waveTexture();
       waterMaterial(material,entry,uniforms);
       entry.material=material
    }catch(error){
       entry.failed=true;
       console.warn('水面着色初始化失败，保留原材质',entry.node,error)
    }
 }

 function resetSample(entry){
    if(entry.query)gl.deleteQuery(entry.query);
    entry.query=null;entry.pending=entry.visible=false;entry.sampled=-1;
    entry.probe.visible=false
 }

 function readSamples(){
    for(const entry of entries){
       if(entry.pending&&gl.getQueryParameter(entry.query,gl.QUERY_RESULT_AVAILABLE)){
          entry.visible=!!gl.getQueryParameter(entry.query,gl.QUERY_RESULT);
          entry.pending=false
       }
    }
 }

 const ready=mirrorWarmup(renderer,scene,registered);
 const mirror=new T.PerspectiveCamera(),aim=new T.Vector3(),normal=new T.Vector3(0,1,0);
 mirror.layers.enable(1);
 const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4(),mirrorProjection=new T.Matrix4();
 const range=new T.Box3(),hidden=[];
 const viewport=new T.Vector2(),lastPosition=new T.Vector3();
 const captures=Array.from({length:2},()=>({
    matrix:new T.Matrix4(),view:new T.Matrix4(),projection:new T.Matrix4()
 }));
 const refreshInterval=coarse?.20:.135,blendDuration=coarse?.16:.11;

 function useReflection(now,shoot=false){
    uniforms.waterReflection.value=cached.target.texture;
    uniforms.waterReflectionMatrix.value=cached.matrix;
    const blend=shoot?1:T.MathUtils.smoothstep(now-cached.time,0,blendDuration);
    uniforms.waterReflectionMix.value=blend;
    uniforms.waterHasPreviousReflection.value=blend<1&&!!previous;
    if(previous&&blend<1){
       uniforms.waterPreviousReflection.value=previous.target.texture;
       uniforms.waterPreviousMatrix.value=previous.matrix
    }
    return true
 }

 function reflection(entry,camera,state,now,solid,reflectInstances){
    const {x:width,y:height}=renderer.getSize(viewport);
    // The instant camera has a portrait sensor even on a landscape display.
    const aspect=camera.aspect||width/Math.max(1,height);
    const moving=!state.shoot&&(state.turning||now-lastMotion<.14);
    const limit=coarse?(moving?192:256):(moving?320:512);
    const scale=limit/Math.max(aspect,1);
    const w=Math.max(1,Math.round(aspect*scale)),h=Math.max(1,Math.round(scale));
    const sameScene=cached?.entry===entry&&cached.night===state.night&&cached.trees===state.trees&&cached.winter===state.winter;
    if(sameScene&&cached.target.width===w&&cached.target.height===h&&
       cached.view.equals(camera.matrixWorld)&&cached.projection.equals(camera.projectionMatrix))return useReflection(now,state.shoot);
    // The cached projection still maps world points during a turn or zoom.
    // Only a large change in eye position makes its reflected parallax stale.
    const reusable=sameScene&&lastPosition.setFromMatrixPosition(cached.view).distanceToSquared(camera.position)<(coarse?3:2)**2;
    // Reproject the previous capture during short turns. Never reuse stale
    // parallax after a long step, and never throttle the shutter.
    const interval=state.turning&&reusable?(state.swift ? .48 : .32):refreshInterval;
    if(renderer.shadowMap.needsUpdate||(!state.shoot&&now-(cached?.time??-Infinity)<interval))return reusable&&useReflection(now,state.shoot);

    mirror.position.copy(camera.position);mirror.position.y=2*entry.height-mirror.position.y;
    camera.getWorldDirection(aim).reflect(normal).add(mirror.position);
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1).reflect(normal);
    mirror.lookAt(aim);mirror.updateMatrixWorld();
    mirror.far=camera.far;mirror.projectionMatrix.copy(camera.projectionMatrix);
    const m=mirror.projectionMatrix.elements;
    // Capture beyond the screen edges so turns reveal cached scenery
    // before reaching the soft boundary of the reflection texture.
    for(const i of [0,5,8,9])m[i]*=.8;
    mirrorProjection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);

    // Oblique near plane clips geometry below the actual surface height.
    plane.set(normal,-entry.height-.008).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(corner));
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();

    // Alternate targets so the shader can blend the two latest captures
    // while still using just one offscreen draw per update.
    const capture=captures[cached===captures[0]?1:0];
    if(!capture.target){
       capture.target=new T.WebGLRenderTarget(w,h);
       capture.target.texture.name='Campus water reflection'
    }else capture.target.setSize(w,h);
    mirror.name='Water reflection '+entry.id;
    range.copy(entry.bounds).expandByScalar(coarse?28:48);
    const renderTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const shadowAuto=renderer.shadowMap.autoUpdate,shadowDirty=renderer.shadowMap.needsUpdate;
    const xr=renderer.xr.enabled;
    const hide=o=>{if(o?.visible){hidden.push(o);o.visible=false}};
    try{
       // Cache only scenery. Remote avatars, names, speech, shadows, tracks
       // and snowflakes are separate scene roots and must not freeze in the image.
       for(const o of scene.children){
          if(o!==state.campus&&o!==state.sky&&o!==state.floor&&!o.isLight&&!o.isPoints)hide(o)
       }
       for(const e of entries){hide(e.mesh);hide(e.probe)}
       for(const {o,box} of solid)if(!range.intersectsBox(box))hide(o);
       renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;
       renderer.xr.enabled=false;
       renderer.setRenderTarget(capture.target);
       if(!ready(state,mirror))return false;
       reflectInstances(mirror,range,()=>renderer.render(scene,mirror));
       capture.matrix.multiplyMatrices(borderMatrix,mirrorProjection);
       capture.view.copy(camera.matrixWorld);capture.projection.copy(camera.projectionMatrix);
       Object.assign(capture,{entry,night:state.night,trees:state.trees,winter:state.winter,time:now});
       previous=reusable&&!state.shoot?cached:null;cached=capture;
       return useReflection(now,state.shoot)
    }catch(error){
       reflectionFailed=true;cached=previous=null;
       console.warn('水面反射停用，继续绘制波纹',error);
       return false
    }finally{
       renderer.setRenderTarget(renderTarget,face,level);
       renderer.xr.enabled=xr;
       renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowDirty;
       for(const o of hidden)o.visible=true;
       hidden.length=0
    }
 }

 function before(camera,frustum,state,solid,reflectInstances){
    const active=state.enabled&&!gl.isContextLost();
    const now=(performance.now()-start)*.001;
    if(active&&(!enabled||!prevView.equals(camera.matrixWorld)||!prevProjection.equals(camera.projectionMatrix))){
       const prior=prevView.elements,next=camera.matrixWorld.elements;
       const turn=prior[8]*next[8]+prior[9]*next[9]+prior[10]*next[10];
       const travel=Math.hypot(prior[12]-next[12],prior[13]-next[13],prior[14]-next[14]);
       if(!enabled||travel>3.5||turn<.82){
          lastMotion=-Infinity;
          for(const entry of entries)resetSample(entry)
       }else lastMotion=now;
       version++;
       prevView.copy(camera.matrixWorld);prevProjection.copy(camera.projectionMatrix)
    }
    enabled=active;
    readSamples();
    uniforms.waterTime.value=now;
    uniforms.waterNight.value=state.night;
    if(uniforms.waterActive.value!==active){
       uniforms.waterActive.value=active;
       refreshMarks()
    }
    if(!state.reflect&&captures.some(c=>c.target)){
       cached=previous=null;
       uniforms.waterReflection.value=uniforms.waterPreviousReflection.value=null;
       for(const c of captures){c.target?.dispose();c.target=null}
    }
    const orthoDistance=camera.isOrthographicCamera?1.7/camera.projectionMatrix.elements[5]:0;
    uniforms.waterOrthoDistance.value=orthoDistance;
    let best=null,bestSize=0;
    for(const entry of entries){
       const distance=orthoDistance||entry.bounds.distanceToPoint(camera.position);
       entry.eligible=active&&!!entry.material&&!entry.failed&&entry.mesh.visible&&
          distance<entry.range&&camera.position.y>entry.height+.012&&frustum.intersectsBox(entry.bounds);
       entry.uniforms.waterHasReflection.value=false;
       if(!entry.eligible){
          if(entry.query)resetSample(entry);
          continue
       }
       entry.probe.visible=!entry.pending&&entry.sampled!==version;
       const reflectionRange=(entry.reflection??0)*(coarse?.76:1);
       const canReflect=state.reflect&&camera.isPerspectiveCamera&&distance<reflectionRange;
       if(reflectionFailed||(!entry.visible&&!state.shoot)||!canReflect)continue;
       // Estimate the projected size of the visible plane and spend the
       // single offscreen pass on the largest nearby surface.
       const d=Math.max(1,distance);
       const size=entry.area/d**2*Math.min(1,(camera.position.y-entry.height+.5)/d);
       if(size>bestSize){
          best=entry;bestSize=size;
          entry.uniforms.waterReflectionWeight.value=1-T.MathUtils.smoothstep(distance,reflectionRange*.8,reflectionRange)
       }
    }
    if(best)best.uniforms.waterHasReflection.value=reflection(best,camera,state,now,solid,reflectInstances)
 }

 const queryWaiting=()=>enabled&&entries.some(e=>e.eligible&&(e.pending||e.visible));
 function wantsFrame(){
    readSamples();
    return needsRecovery||enabled&&entries.some(e=>e.eligible&&(e.visible||(!e.pending&&e.sampled!==version)))
 }

 // Three reports shader link errors separately from render exceptions. Restore
 // the original material program and the map's markings on the next frame.
 function render(camera,photo){
    const debug=renderer.debug,old=debug.onShaderError;
    needsRecovery=false;
    debug.onShaderError=(context,program,vertex,fragment)=>{
       const kind=Number(context.getShaderSource(fragment)?.match(/^#define CAMPUS_WATER (\d+)/m)?.[1]);
       for(const entry of entries)if(entry.kind===kind){
          entry.failed=true;entry.material.needsUpdate=true;
          needsRecovery=true;refreshMarks()
       }
       if(old)old(context,program,vertex,fragment);
       else console.error(context.getProgramInfoLog(program),context.getShaderInfoLog(vertex),context.getShaderInfoLog(fragment));
    };
    try{if(photo)photo.render();else renderer.render(scene,camera)}
    finally{debug.onShaderError=old}
 }

 renderer.domElement.addEventListener('webglcontextlost',()=>{
    // Dispose while the previous GL state still owns the target listeners.
    cached=previous=null;
    uniforms.waterReflection.value=uniforms.waterPreviousReflection.value=null;
    for(const c of captures){c.target?.dispose();c.target=null}
 });
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
    for(const entry of entries){
       entry.query=null;
       resetSample(entry)
    }
    cached=previous=null;reflectionFailed=false
 });
 return {get garden(){return entries.find(e=>e.id==='garden')},register,has:mesh=>registered.has(mesh),finish,refreshMarks,before,
    render,waiting:()=>needsRecovery||queryWaiting(),wantsFrame,interval:coarse?1000/15:1000/24}
}
