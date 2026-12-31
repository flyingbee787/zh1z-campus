// Only complete opaque faces can mask an object. A window, an open
// corridor or a partially covered bounding box must remain visible.
import * as T from 'three'
const A=new T.Vector3(),B=A.clone(),C=A.clone(),D=A.clone(),E=A.clone(),F=A.clone()
// Find actual pairs of triangles on either side of a common diagonal.
// Require exact shared endpoints, a convex outline and coplanarity.
function extract(part,walls){
 const {o}=part,g=o.geometry,pos=g.attributes.position,idx=g.index.array,m=o.material;
 if(m.side!==T.DoubleSide||m.transparent||m.alphaTest||m.alphaMap||m.opacity!==1||m.name==='FenceWire')return;
 const pending=new Map();
 for(let i=0;i<idx.length;i+=3){
    A.fromBufferAttribute(pos,idx[i]);B.fromBufferAttribute(pos,idx[i+1]);C.fromBufferAttribute(pos,idx[i+2]);
    if(E.subVectors(B,A).cross(F.subVectors(C,A)).lengthSq()<16)continue;
    A.applyMatrix4(o.matrixWorld);B.applyMatrix4(o.matrixWorld);C.applyMatrix4(o.matrixWorld);
    const ab=A.distanceToSquared(B),bc=B.distanceToSquared(C),ca=C.distanceToSquared(A);
    if(Math.min(ab,bc,ca)<.64)continue;
    let [a,b,c]=ab>=bc&&ab>=ca?[A,B,C]:bc>=ca?[B,C,A]:[C,A,B];
    if((a.x-b.x||a.y-b.y||a.z-b.z)>0)[a,b]=[b,a];
    const key=[a.x,a.y,a.z,b.x,b.y,b.z].join('/');
    const d=pending.get(key);
    if(!d){pending.set(key,c.clone());continue}
    const normal=new T.Vector3().crossVectors(E.subVectors(b,a),F.subVectors(c,a));
    const area=normal.length();normal.normalize();
    if(Math.abs(normal.dot(D.subVectors(d,a)))>.00001)continue;
    if(E.subVectors(b,a).cross(F.subVectors(d,a)).dot(normal)>-1)continue;
    if(E.subVectors(d,c).cross(F.subVectors(a,c)).dot(normal)*E.subVectors(d,c).cross(F.subVectors(b,c)).dot(normal)>=-.1)continue;
    pending.delete(key);
    const points=[a.clone(),c.clone(),b.clone(),d];
    const box=new T.Box3().setFromPoints(points);
    walls.push({o,box,points,normal,area,center:a.clone().lerp(b,.5),score:0})
 }
}
function shadow(w,eye,planes){
 const points=w.points,normal=w.normal;
 for(let i=0;i<4;i++){
    const p=planes[i];
    p.normal.crossVectors(E.subVectors(points[i],eye),F.subVectors(points[(i+1)%4],eye)).normalize();
    if(p.normal.dot(D.subVectors(w.center,eye))<0)p.normal.negate();
    p.constant=-p.normal.dot(eye)
 }
 const back=planes[4];back.normal.copy(normal).multiplyScalar(Math.sign(normal.dot(D.subVectors(w.center,eye))));back.constant=-back.normal.dot(w.center)
}
function inside(box,planes){
 const a=box.min,b=box.max;
 for(let i=4;i>=0;i--){
    const p=planes[i],n=p.normal;
    if(n.x*(n.x>0?a.x:b.x)+n.y*(n.y>0?a.y:b.y)+n.z*(n.z>0?a.z:b.z)+p.constant<.04)return false
 }
 return true
}
export function occlusion(solid,water){
 const walls=[],ranked=[];
 for(const part of solid){
    if(part.detailRange||water.has(part.o)||!part.o.geometry.index)continue;
    const tag=part.o.userData.layer||part.o.parent.userData.layer||'';
    if(/^(06|07|08|22|28|34|40|46)/.test(tag))continue;
    extract(part,walls);
 }
 // Broad phase: only faces within 9 m can enter the small CPU budget.
 const grid=new Map(),key=(x,z)=>x*65536+z,cell=x=>Math.floor(x/12);
 for(const w of walls){
    const {min:a,max:b}=w.box;
    for(let x=cell(a.x-9);x<=cell(b.x+9);x++)
    for(let z=cell(a.z-9);z<=cell(b.z+9);z++){
       const id=key(x,z);
       if(!grid.has(id))grid.set(id,[]);
       grid.get(id).push(w)
    }
 }

 const volumes=Array.from({length:12},()=>Array.from({length:5},()=>new T.Plane()));
 let n=0;
 function hidden(box){
    for(let i=0;i<n;i++)if(inside(box,volumes[i]))return true
    return false
 }
 function begin(camera,frustum,active){
   n=0
   if(!active)return
   const eye=camera.position
   ranked.length=0
   const near=grid.get(key(cell(eye.x),cell(eye.z)));
   if(!near)return;
   for(const w of near){
      const h=Math.abs(w.normal.dot(D.subVectors(w.center,eye)));
      if(h<Math.max(.5,camera.near*4)||h>9||!frustum.intersectsBox(w.box))continue;
      const d=Math.max(1,w.box.distanceToPoint(eye));
      if(d>9)continue;
      w.score=w.area*h/(d*d*d);
      if(w.score<.15)continue;
      let visible=w.o.material.visible&&w.o.material.colorWrite;
      for(let p=w.o;p;p=p.parent)if(!p.visible){visible=false;break}
      if(visible)ranked.push(w)
   }
   ranked.sort((a,b)=>b.score-a.score);
   for(const w of ranked){
     if(n===volumes.length)break;
     let skip=false;
     for(let i=0;i<n;i++)if(inside(w.box,volumes[i])){skip=true;break}
     if(!skip)shadow(w,eye,volumes[n++])
   }
 }
 return {hidden,begin}
}
