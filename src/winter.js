import * as T from 'three';
import {christmasTree} from './christmas-tree.js';
import {bytes} from './preview-mesh.js';
const manifest={anchorThree:[-94,.195,-182],height:{width:1664,height:2816},lite:{width:832,height:1408}};

async function inflate(data){
 return new Response(new Blob([bytes(data)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function snowfall(texture,count){
 const cloud=new T.BufferGeometry(),seed=new Float32Array(count*3);
 for(let i=0;i<seed.length;i++)seed[i]=Math.random();
 cloud.setAttribute('position',new T.BufferAttribute(seed,3));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 uniforms:{skyHeight:{value:texture},clock:{value:0}},
 vertexShader:`
 uniform highp sampler2D skyHeight;
 uniform float clock;
 varying float opacity;
 void main(){
   vec3 span=vec3(32.,18.,32.);
   vec3 p=position*span;
   p.y-=clock*(1.+position.x*.68);
   p.x+=sin(clock*.83+position.z*45.)*.63+clock*.3;
   p.z+=sin(clock*.55+position.y*71.)*.52;
   vec3 delta=mod(p-cameraPosition+span*.5,span)-span*.5;
   p=cameraPosition+delta;
   vec2 uv=(vec2(p.x,-p.z)+vec2(208.,328.))/vec2(416.,704.);
   float ground=texture(skyHeight,uv).r*51.;
   float d=length(delta);
   opacity=smoothstep(.35,1.6,d)*(1.-smoothstep(9.,16.,d))*smoothstep(ground,ground+.24,p.y);
   vec4 mv=viewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp((14.+position.z*13.)/max(1.,-mv.z),1.5,6.);
 }`,
 fragmentShader:`
 varying float opacity;
 void main(){
    float alpha=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(.96,.985,1.,opacity*alpha*.86);
 }`});
 const points=new T.Points(cloud,mat);points.frustumCulled=false;points.renderOrder=900;
 return points
}
function cap(){
 const group=new T.Group(),fur=new T.MeshStandardMaterial({color:0xfff8ee,emissive:0x444044});
 const red=new T.MeshStandardMaterial({color:0xdb1436,emissive:0x700922});
 const brim=new T.Mesh(new T.TorusGeometry(.10,.025,9,28),fur);
 brim.rotation.x=Math.PI/2;
 const cloth=new T.ConeGeometry(.105,.19,28,10),a=cloth.attributes.position;
 for(let i=0;i<a.count;i++){
    const t=a.getY(i)/.19+.5;
    a.setXYZ(i,a.getX(i)+.147*t*t,t*.34-.215*t*t,a.getZ(i))
 }
 cloth.computeVertexNormals();
 const pom=new T.Mesh(new T.SphereGeometry(.036,16,12),fur);
 pom.position.set(.15,.112,0);
 group.add(brim,new T.Mesh(cloth,red),pom);
 return group
}
export async function winterScene(renderer){
 const small=matchMedia('(pointer:coarse)').matches||renderer.capabilities.maxTextureSize<2816;
 const key=small?'lite':'height',{width,height}=manifest[key];
 const data=await inflate(winterFiles[key]);
 if(data.byteLength!==width*height)throw Error('Invalid snow mask');
 const tree=christmasTree();
 const raw=new Uint8Array(data),mask=new T.DataTexture(raw,width,height,T.RedFormat);
 mask.needsUpdate=true;
 const group=new T.Group(),flakes=snowfall(mask,small?1550:3300);
 const lamps=tree.getObjectByName('ChristmasLights'),star=tree.getObjectByName('ChristmasStar');
 const limit=small?280:650,stamps=new T.InstancedMesh(new T.CircleGeometry(1,12),
   new T.MeshBasicMaterial({color:0x39526d,transparent:true,opacity:.51,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),limit);
 stamps.count=0;stamps.frustumCulled=false;
 const times=new Float64Array(limit),tracks=new WeakMap(),print=new T.Object3D();
 let cursor=0;
 function trail(root,air,time){
    const p=root.position,last=tracks.get(root);
    if(!last){tracks.set(root,{p:p.clone(),side:1,air});return}
    const dx=p.x-last.p.x,dz=p.z-last.p.z,d=Math.hypot(dx,dz);
    if(air||d>3){last.p.copy(p);last.air=air;return}
    if(!last.air&&d<.51)return;
    const yaw=d>.01?Math.atan2(dx,dz):root.rotation.y;
    last.p.copy(p);
    const x=Math.floor((p.x+208)*width/416),y=Math.floor((328-p.z)*height/704);
    if(x>=0&&x<width&&y>=0&&y<height&&Math.abs(raw[y*width+x]*.2-p.y)<.31){
       for(let k=last.air?2:1;k;k--){
          const s=last.side;last.side=-s;
          print.position.set(p.x+s*.13*Math.cos(yaw),p.y+.018,p.z-s*.13*Math.sin(yaw));
          print.rotation.set(-Math.PI/2,yaw+s*.14,0,'YXZ');
          print.scale.set(.087,.146,1);print.updateMatrix();
          stamps.setMatrixAt(cursor,print.matrix);times[cursor]=time+75;
          stamps.count=Math.max(stamps.count,cursor+1);cursor=(cursor+1)%limit;
          stamps.instanceMatrix.needsUpdate=true
       }
    }
    last.air=false
 }
 const hat=cap(),empty=new T.Matrix4().makeScale(0,0,0);
 group.add(tree,flakes,stamps);
 function blockTree(p,q){
    const [x,y,z]=manifest.anchorThree;
    if(p.y>y+9||Math.abs(q.x-x)>3.1||Math.abs(q.z-z)>3.1)return;
    const r=Math.min(3.1,Math.hypot(p.x-x,p.z-z)),d=Math.hypot(q.x-x,q.z-z);
    if(d>=r)return;
    if(d<.001){q.x=p.x;q.z=p.z;return}
    q.x=x+(q.x-x)*r/d;q.z=z+(q.z-z)*r/d
 }
 return {group,mask,trail,blockTree,update(lens,actor,night,hatOn,section){
    const t=performance.now()/1000;
    group.visible=!section;
    flakes.visible=lens.isPerspectiveCamera;
    flakes.material.uniforms.clock.value=t;
    lamps.material.emissiveIntensity=(night?3.2:.6)+.4*Math.sin(t*2.6);
    star.material.emissiveIntensity=(night?2.2:.5)+.3*Math.sin(t*1.8);
    if(actor){
       if(!hat.parent)actor.root.getObjectByName('HatMount').add(hat);
       hat.visible=hatOn;hat.rotation.z=.07*Math.sin(t*3);
       trail(actor.root,actor.m.air,t)
    }
    for(let i=0;i<stamps.count;i++)if(times[i]&&times[i]<t){
       stamps.setMatrixAt(i,empty);times[i]=0;stamps.instanceMatrix.needsUpdate=true
    }
 },dispose(){
    hat.removeFromParent();group.removeFromParent();group.add(hat);
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    stamps.dispose();mask.dispose()
 }}
}
