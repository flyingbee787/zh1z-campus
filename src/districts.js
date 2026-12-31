// Batch distant static meshes in ordinary perspective views. Keep the
// originals attached to their glTF roots for raycasts, reflections and picking.
import * as T from 'three'
const center=new T.Vector3(),p=center.clone(),normalMatrix=new T.Matrix3()
function merge(parts){
 const first=parts[0].o,geo=new T.BufferGeometry()
 const nv=parts.reduce((n,v)=>n+v.o.geometry.attributes.position.count,0)
 const ni=parts.reduce((n,v)=>n+v.o.geometry.index.count,0)
 const ix=nv<65535?new Uint16Array(ni):new Uint32Array(ni)
 const pos=new Float32Array(3*nv),normal=new Int8Array(3*nv)
 const attrs=first.geometry.attributes
 const uv=attrs.uv&&attrs.coating?new Float32Array(2*nv):null
 const color=attrs.color?new Uint16Array(3*nv):null,coat=attrs.coating?new Uint16Array(4*nv):null
 const half=T.DataUtils.toHalfFloat
 let n=0,i=0
 for(const {o} of parts){
    const {position:a,normal:b,uv:t,color:c,coating:k}=o.geometry.attributes
    normalMatrix.getNormalMatrix(o.matrixWorld)
    for(const j of o.geometry.index.array)ix[i++]=j+n
    for(let j=0;j<a.count;j++,n++){
       p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).toArray(pos,n*3)
       p.fromBufferAttribute(b,j).applyNormalMatrix(normalMatrix)
       normal[3*n]=Math.round(127*p.x);normal[3*n+1]=Math.round(127*p.y);normal[3*n+2]=Math.round(127*p.z)
       if(uv){uv[2*n]=t.getX(j);uv[2*n+1]=t.getY(j)}
       if(color){color[3*n]=half(c.getX(j));color[3*n+1]=half(c.getY(j));color[3*n+2]=half(c.getZ(j))}
       if(coat){coat[4*n]=half(k.getX(j));coat[4*n+1]=half(k.getY(j));coat[4*n+2]=half(k.getZ(j));coat[4*n+3]=half(k.getW(j))}
    }
 }
 geo.setIndex(new T.BufferAttribute(ix,1))
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 if(uv)geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 if(color)geo.setAttribute('color',new T.Float16BufferAttribute(color,3))
 if(coat)geo.setAttribute('coating',new T.Float16BufferAttribute(coat,4))
 geo.computeBoundingBox();geo.computeBoundingSphere()
 const mesh=new T.Mesh(geo,first.material)
 mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.frustumCulled=mesh.castShadow=false
 mesh.receiveShadow=true
 mesh.visible=false
 return mesh
}
// A second, colourless depth pass using world-space coordinates. The
// original remains available to sections, stills and the normal camera.
function depthTiles(depth){
 const group=new T.Group(),cells=new Map()
 group.renderOrder=-10;group.visible=false
 for(const o of depth.children){
    const geo=o.geometry
    geo.computeBoundingBox()
    geo.boundingBox.getCenter(center).applyMatrix4(o.matrixWorld)
    const key=Math.floor(center.x/80)*4096+Math.floor(center.z/80)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(o)
 }
 const m=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2})
 for(const items of cells.values()){
   const n=items.reduce((total,o)=>total+o.geometry.attributes.position.count,0)
   const a=new Float32Array(3*n)
   let off=0
   for(const o of items){
      const pos=o.geometry.attributes.position
      for(let j=0;j<pos.count;j++,off+=3)p.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).toArray(a,off)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(a,3))
   geo.computeBoundingSphere()
   const z=new T.Mesh(geo,m);z.matrixWorldAutoUpdate=z.matrixAutoUpdate=false;group.add(z)
 }
 return group
}
export function districts(solid,water,scene,depth){
 const tiles=depthTiles(depth);scene.add(tiles)

 const buckets=new Map(),groups=[],layer=new T.Group()
 layer.name='远景合批';layer.visible=false;scene.add(layer)
 for(const v of solid){
   const {o,box,base}=v,g=o.geometry,m=o.material
   if(base||v.detailRange||water.has(o)||m.transparent||!g.index||!g.attributes.normal||g.attributes.position.count>4800||
      !m.isMeshStandardMaterial||m.side!==T.DoubleSide||m.alphaTest||m.alphaMap||m.map||m.name==='FenceWire'||
      !m.depthWrite||!m.colorWrite||o.matrixWorld.determinant()<=0||box.getSize(p).length()>125)continue
   if(!g.attributes.coating&&(m.vertexColors||m.emissiveMap||m.aoMap||m.roughnessMap||m.metalnessMap||m.normalMap))continue
   const id=g.attributes.coating?'array'+o.userData.batchSize:[m.name,m.color.getHex(),m.emissive.getHex(),m.emissiveIntensity,m.roughness,m.metalness].join('/')
   box.getCenter(center)
   const key=[id,Math.floor(center.x/80),Math.floor(center.z/80)].join(':')
   let parts=buckets.get(key)
   if(!parts)buckets.set(key,parts=[])
   parts.push(v)
 }
 for(const parts of buckets.values()){
   if(parts.length<3)continue
   const mesh=merge(parts)
   layer.add(mesh)
   const group={parts,mesh,box:mesh.geometry.boundingBox,far:false,use:false}
   groups.push(group)
   for(const v of parts)v.group=group
 }
 let enabled=false
 function prepare(active,frustum,eye,walls){
   if(enabled&&!active)for(const g of groups)g.use=g.mesh.visible=false
   enabled=active
   if(!active)return
   for(const g of groups){
      g.use=false;g.mesh.visible=false
      if(!frustum.intersectsBox(g.box))continue
      const distance=g.box.distanceToPoint(eye)
      g.far=distance>(g.far?54:66)
      if(!g.far)continue
      // A wide district can graze the frustum with none of its parts
      // visible. Do not draw the whole cell for just one small object.
      let safe=true,visibleParts=0
      for(const {o,box} of g.parts){
         if(frustum.intersectsBox(box)&&!walls.hidden(box))visibleParts++
         if(!o.visible||!o.parent.visible||!o.material.colorWrite||o.material.transparent){safe=false;break}
      }
      if(!safe||visibleParts<2||visibleParts*3<g.parts.length)continue
      g.use=true;g.mesh.visible=!walls.hidden(g.box)
      g.mesh.renderOrder=Math.min(240,Math.floor(distance/4))
   }
 }
 // Switch only for the main view, after the mirror and water passes.
 function draw(depth,render){
   if(!enabled)return render()
   tiles.visible=depth.visible
   depth.visible=false
   layer.visible=true
   try{return render()}finally{
     layer.visible=false
     depth.visible=tiles.visible
     tiles.visible=false
   }
 }
 return {prepare,draw,groups}
}
