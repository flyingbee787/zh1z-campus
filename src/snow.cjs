// Rasterize the local map during packaging so snow follows roofs and paths.
// Only the two compressed height fields are embedded in the preview.
const assert=require('node:assert/strict'),zlib=require('node:zlib');
module.exports=function snowMasks(bytes){
 const start=20+bytes.readUInt32LE(12), j=JSON.parse(bytes.subarray(20,start));
 function data(id){
  const a=j.accessors[id],b=j.bufferViews[a.bufferView];
  assert(!b.byteStride&&!a.sparse);
  const Type=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array})[a.componentType];
  return new Type(bytes.buffer,bytes.byteOffset+start+8+(b.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1))
 }
 const W=1664,H=2816,x0=-208,y0=-328,ppm=4;
 const mask=Buffer.alloc(W*H);
 const foliage=new Set('Foliage Foliage2 LeafShade LeafLight Hedge Hedge2 Hedge3 FlowerPink VioletBloom Petal Flower Pink Fern Herb FernTip Topiary0 Topiary1 Topiary2 Topiary3 Topiary4 GlossGreen'.split(' '));
 function raster(a,b,c,p){
  const x=p[a],y=p[a+1],z=p[a+2],u=p[b]-x,v=p[b+1]-y,s=p[c]-x,t=p[c+1]-y;
  const det=u*t-v*s;
  if(Math.abs(det)<1e-6)return;
  const left=Math.max(0,Math.ceil(x+Math.min(0,u,s))),right=Math.min(W-1,Math.floor(x+Math.max(0,u,s)));
  const lo=Math.max(0,Math.ceil(y+Math.min(0,v,t))),hi=Math.min(H-1,Math.floor(y+Math.max(0,v,t)));
  if(left>right||lo>hi)return;
  for(let row=lo;row<=hi;row++)for(let col=left;col<=right;col++){
    const f=((col-x)*t-(row-y)*s)/det,g=((row-y)*u-(col-x)*v)/det;
    if(f< -1e-7||g< -1e-7||f+g>1.0000001)continue;
    const value=Math.round(5*(z+f*(p[b+2]-z)+g*(p[c+2]-z)));
    if(value>255)throw Error('Height overflow');
    if(value>mask[row*W+col])mask[row*W+col]=value
  }
 }
 for(const n of j.nodes){
  assert(!n.children&&!n.matrix);
  if(n.mesh==null)continue; // A cleared planting bed can leave a transform with no triangles.
  const e=n.extras||{};
  if(Number.isInteger(e.species))continue;
  if(['fitout','water_unit','meal_unit','dorm_unit'].some(k=>e[k]!=null))continue;
  const [X,Y,Z]=n.translation||[0,0,0],[sx,sy,sz]=n.scale||[1,1,1],[a,b,c,d]=n.rotation||[0,0,0,1];
  for(const pr of j.meshes[n.mesh].primitives){
    const name=j.materials[pr.material].name;
    if(foliage.has(name)||['Bole','Trunk','FenceWire','Net','NetCord'].includes(name))continue;
    const v=data(pr.attributes.POSITION),p=new Float64Array(v.length),ix=data(pr.indices);
    for(let i=0;i<v.length;i+=3){
       const x=v[i]*sx,y=v[i+1]*sy,z=v[i+2]*sz;
       const l=2*(b*z-c*y),m=2*(c*x-a*z),r=2*(a*y-b*x);
       p[i]=(X+x+d*l+b*r-c*m-x0)*ppm-.5;
       p[i+1]=(-Z-z-d*r-a*m+b*l-y0)*ppm-.5;
       p[i+2]=Y+y+d*m+c*l-a*r
    }
    for(let i=0;i<ix.length;i+=3)raster(ix[i]*3,ix[i+1]*3,ix[i+2]*3,p)
  }
 }

 const lite=Buffer.alloc(W*H/4);
 for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
    const k=y*W+x;
    lite[y/2*(W/2)+x/2]=Math.max(mask[k],mask[k+1],mask[k+W],mask[k+W+1])
 }
 const pack=b=>zlib.gzipSync(b,{level:9}).toString('base64');
 return {height:pack(mask),lite:pack(lite)}
}
