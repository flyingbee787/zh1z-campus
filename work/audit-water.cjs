// Run after start.py --build. Report every node and primitive in the verified GLB.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync,writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const T=require('three');

const root=resolve(__dirname,'..');
const manifest=require('../assets/campus.map.json');
const file=readFileSync(resolve(root,'output',manifest.geometry));
const sha256=createHash('sha256').update(file).digest('hex');
assert.equal(sha256,manifest.sha256,'Restore the locked GLB with start.py first');
assert.equal(file.toString('ascii',0,4),'glTF');
const jsonEnd=20+file.readUInt32LE(12);
const gltf=JSON.parse(file.toString('utf8',20,jsonEnd));
assert.equal(file.toString('ascii',jsonEnd+4,jsonEnd+7),'BIN');
const bin=jsonEnd+8;
const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const widths={SCALAR:1,VEC3:3};
function accessor(id){
 const a=gltf.accessors[id],view=gltf.bufferViews[a.bufferView],Type=types[a.componentType];
 const width=widths[a.type],stride=(view.byteStride??width*Type.BYTES_PER_ELEMENT)/Type.BYTES_PER_ELEMENT;
 assert.ok(!a.sparse&&view.buffer===0);
 const length=(a.count-1)*stride+width;
 const start=file.byteOffset+bin+(view.byteOffset??0)+(a.byteOffset??0);
 return {array:new Type(file.buffer,start,length),stride,count:a.count};
}
const a=new T.Vector3(),b=a.clone(),c=a.clone(),cross=a.clone(),edge=a.clone();
const rounded=n=>+n.toFixed(5);
function reportPrimitive(primitive,world){
 assert.ok((primitive.mode??4)===4);
 const p=accessor(primitive.attributes.POSITION);
 const indices=primitive.indices!=null?accessor(primitive.indices):null;
 const point=(target,i)=>target.fromArray(p.array,p.stride*(indices?indices.array[i]:i)).applyMatrix4(world);
 const bounds=new T.Box3(),levels=new Map();
 const count=(indices??p).count;
 for(let i=0;i<count;i+=3){
   point(a,i);point(b,i+1);point(c,i+2);
   bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
   if(Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>.0015)continue;
   const level=Math.round((a.y+b.y+c.y)*1000/3)/1000;
   cross.subVectors(b,a).cross(edge.subVectors(c,a));
   const flat=Math.abs(cross.y)>.999*cross.length();
   if(!flat)continue;
   const key=level+(cross.y>0?' up':' down');
   const data=levels.get(key)??{height:level,facing:cross.y>0?'up':'down',triangles:0,area:0,bounds:new T.Box3()};
   data.triangles++;data.area+=Math.abs(cross.y)*.5;
   data.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
   levels.set(key,data);
 }
 const box=b=>[b.min.toArray().map(rounded),b.max.toArray().map(rounded)];
 return {material:gltf.materials[primitive.material]?.name,triangles:count/3,bounds:box(bounds),
   levels:[...levels.values()].map(d=>({...d,area:rounded(d.area),bounds:box(d.bounds)})).sort((l,r)=>r.area-l.area)};
}
const records=[];
function visit(index,parent){
 const node=gltf.nodes[index];
 const local=new T.Matrix4();
 if(node.matrix)local.fromArray(node.matrix);
 else local.compose(new T.Vector3().fromArray(node.translation??[0,0,0]),
   new T.Quaternion().fromArray(node.rotation??[0,0,0,1]),new T.Vector3().fromArray(node.scale??[1,1,1]));
 const world=new T.Matrix4().multiplyMatrices(parent,local);
 records.push({index,name:node.name,extras:node.extras,primitives:
   (gltf.meshes[node.mesh]?.primitives??[]).map(p=>reportPrimitive(p,world))});
 for(const child of node.children??[])visit(child,world);
}
for(const index of gltf.scenes[gltf.scene??0].nodes)visit(index,new T.Matrix4());
const materials=gltf.materials.map(m=>({name:m.name,alphaMode:m.alphaMode??'OPAQUE',pbr:m.pbrMetallicRoughness}));
const fileName=process.argv[2]??resolve(root,'output/water-map-audit.json');
writeFileSync(fileName,JSON.stringify({sha256,materials,nodes:records}));
console.log(`Scanned ${records.length} nodes, ${materials.length} materials, ${records.reduce((sum,r)=>sum+r.primitives.length,0)} primitive instances. ${fileName}`);
