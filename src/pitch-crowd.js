import * as T from 'three';
import {characterOptions,createCharacter,disposeAppearance} from './characters.js';
import {distantBirds} from './ride.js';
import {colors,kits} from './live-panel.js';

// Bake each compact character at rest, once per uniform. Preserve its UVs,
// silhouette, face and vertex colours. Instance attributes drive dye and gait.
function batch(character,kit,capacity,mount){
 const actor=createCharacter(character,true);
 actor.tint(colors[0][1],kits.get(kit)[1]);
 if(mount)actor.pose(0,0,0,true,0,0,0,-1,null,{time:0,speed:.6,bake:true,mount});
 actor.root.updateMatrixWorld(true);
 const positions=[],indices=[],rgb=[],uv=[],weights=[];
 const vec=new T.Vector3(),tint=new T.Color();
 let atlas=null;
 actor.root.traverseVisible(o=>{
    if(!o.isMesh)return;
    const {position,color,uv:coords}=o.geometry.attributes;
    const start=positions.length/3;
    const skin=o.material.name==='Gradient';
    const map=o.material.map;
    if(map)atlas=map;
    for(let i=0;i<position.count;i++){
       // Include the rider's bent knees when baking the distant mesh.
       o.getVertexPosition(i,vec).applyMatrix4(o.matrixWorld);
       positions.push(vec.x,vec.y,vec.z);
       if(color&&o.material.vertexColors)tint.fromBufferAttribute(color,i);else tint.copy(o.material.color);
       rgb.push(tint.r,tint.g,tint.b);
       if(map&&coords)uv.push(coords.getX(i),coords.getY(i));else uv.push(.5,.008);
       const dye=o.material.userData.dyeWeight||
          (skin&&tint.b<.32&&tint.r>.18&&!o.name.startsWith('Uniform-')?T.MathUtils.smoothstep(tint.r,.18,.85):0);
       const swing=o.name.startsWith('Leg')?Math.sign(vec.x)*Math.max(0,.39-vec.y)*.48:0;
       weights.push(dye,swing)
    }
    if(o.geometry.index)for(const i of o.geometry.index.array)indices.push(i+start);
    else for(let i=0;i<position.count;i++)indices.push(i+start)
 });
 disposeAppearance(actor.root);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('motion',new T.Float32BufferAttribute(weights,2));
 g.setIndex(indices);g.computeVertexNormals();
 const looks=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('look',looks);
 const material=new T.MeshLambertMaterial({map:atlas,vertexColors:true,side:T.DoubleSide});
 material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 look;attribute vec2 motion;\n'+s.vertexShader
      .replace('#include <color_vertex>','#include <color_vertex>\n vColor.rgb=mix(vColor.rgb,look.rgb*(.58+.65*color.g),motion.x);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=motion.y*look.w; transformed.y+=.018*abs(look.w);');
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n totalEmissiveRadiance*=diffuseColor.rgb;')
 };
 const mesh=new T.InstancedMesh(g,material,capacity);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;
 mesh.name='球场远景 · '+characterOptions.get(character).label+' · '+kits.get(kit)[0];
 return mesh
}

export function pitchCrowd(scene){
 const birds=distantBirds(scene);
 const groups=new Map(),dummy=new T.Object3D(),palette=colors.map(([,hex])=>new T.Color(hex));
 const mobile=document.body.classList.contains('touchMode');
 let timing=0,frames=0,detailed=mobile?4:8,limit=mobile?32:64;
 function start(dt){
    birds.start();
    if(dt>0&&dt<.1){
       timing+=dt;frames++;
       if(frames>=35){
          const avg=timing/frames;
          if(avg>.034){detailed=Math.max(2,detailed-1);limit=Math.max(mobile?18:32,limit-6)}
          if(avg<.021){detailed=Math.min(mobile?5:9,detailed+1);limit=Math.min(mobile?40:72,limit+4)}
          timing=frames=0
       }
    }
    for(const mesh of groups.values())mesh.count=0;
 }
 function add(p,night){
    const mount=p.riding?(p.mount==='peacock'&&birds.add(p,night)?'peacock':'broom'):'';
    const key=p.character+'/'+p.kit+'/'+mount;
    let mesh=groups.get(key);
    if(!mesh){
       mesh=batch(p.character,p.kit,72,mount);groups.set(key,mesh);scene.add(mesh)
    }
    const index=mesh.count++,c=palette[p.color];
    dummy.position.copy(p.smooth);dummy.rotation.y=p.facing;
    dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
    mesh.geometry.attributes.look.setXYZW(index,c.r,c.g,c.b,p.air?0:Math.sin(p.step)*p.stride);
    mesh.material.emissive.setScalar(night?.29:.15)
 }
 function finish(){
    birds.finish();
    for(const mesh of groups.values()){
       mesh.visible=mesh.count>0;
       if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.geometry.attributes.look.needsUpdate=true}
    }
 }
 function hide(){birds.hide();for(const mesh of groups.values())mesh.visible=false}
 return {start,add,finish,hide,get detailed(){return detailed},get limit(){return limit}}
}
