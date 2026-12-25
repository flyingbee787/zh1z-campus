import * as T from 'three';

// Measurements from the front sheet, in pixels above the soles. The side
// sheet gives front and back depths relative to the ankle axis (+Z forward).
export const height=1350;
export const smooth=(low,high,value)=>T.MathUtils.smoothstep(value,low,high);
const {cos,sin,PI}=Math;

// Section rows: height, half width, front, back, optional lateral centre.
// Interpolate in height so the face, clothes and joints use the same contour.
export function profile(rows){
 const last=rows.length-1;
 return y=>{
    y=T.MathUtils.clamp(y,rows[0][0],rows[last][0]);
    let i=0;
    while(i<last-1&&rows[i+1][0]<y)i++;
    const a=rows[i],b=rows[i+1],prev=rows[Math.max(0,i-1)],next=rows[Math.min(last,i+2)];
    const span=b[0]-a[0],t=(y-a[0])/span;
    function cubic(column){
       const start=(b[column]-prev[column])/(b[0]-prev[0]);
       const end=(next[column]-a[column])/(next[0]-a[0]);
       return T.MathUtils.lerp(a[column],b[column],t*t*(3-2*t))+
              span*t*(1-t)*((1-t)*start-t*end)
    }
    const front=cubic(2),back=cubic(3);
    return {width:cubic(1),depth:(front-back)/2,z:(front+back)/2,x:a.length>4?cubic(4):0}
 }
}

export function grid(columns,rows,sample,wrapped=false){
 const positions=[],colors=[],uv=[],faces=[],stride=columns+1;
 for(let row=0;row<=rows;row++){
    for(let col=0;col<=columns;col++){
       const [x,y,z,shade=1,u=col/columns,v=row/rows]=sample(col/columns,row/rows);
       positions.push(x/height,y/height,z/height);
       if(typeof shade==='number')colors.push(shade,shade,shade);
       else colors.push(shade.r,shade.g,shade.b);
       uv.push(u,v);
       if(col<columns&&row<rows){
          const i=row*stride+col;
          faces.push(i,i+1,i+stride,i+1,i+stride+1,i+stride)
       }
    }
 }
 const geometry=new T.BufferGeometry();
 geometry.userData.columns=columns;
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(faces);
 geometry.computeVertexNormals();
 if(wrapped){
    const normal=geometry.attributes.normal,first=new T.Vector3(),last=new T.Vector3();
    for(let row=0;row<=rows;row++){
       const i=row*stride;
       first.fromBufferAttribute(normal,i).add(last.fromBufferAttribute(normal,i+columns)).normalize();
       normal.setXYZ(i,first.x,first.y,first.z);
       normal.setXYZ(i+columns,first.x,first.y,first.z)
    }
 }
 return geometry
}

export function loft(section,low,high,columns,rows,sculpt){
 let ring,y;
 return grid(columns,rows,(u,v)=>{
    if(u===0){
       y=T.MathUtils.lerp(low,high,(1-cos(PI*v))/2);
       ring=section(y)
    }
    const angle=(u*2-1)*PI;
    const x=ring.x+ring.width*sin(angle),z=ring.z+ring.depth*cos(angle);
    return sculpt?sculpt(x,y,z,angle):[x,y,z]
 },true)
}

function seededRandom(seed){
 return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296
 }
}

// Tile fine directional fibres under the separate tufts. A second UV set
// leaves the uniform atlas in place when the player changes clothes.
export function coatTexture(){
 const canvas=document.createElement('canvas'),size=256;
 canvas.width=canvas.height=size;
 const context=canvas.getContext('2d');
 context.fillStyle='#ababab';context.fillRect(0,0,size,size);
 const random=seededRandom(57);
 for(let i=0;i<5200;i++){
    const x=random()*size,y=random()*size;
    const lean=sin(x*PI/32+y*PI/64)*4+random()*9-4.5;
    const length=5+random()*21;
    context.strokeStyle=random()<.5?'rgba(58,58,58,.4)':'rgba(255,255,255,.62)';
    context.lineWidth=.55+random()*.98;
    context.beginPath();
    for(const dx of [0,x<size/2?size:-size]){
       for(const dy of [0,-size]){
          context.moveTo(x+dx,y+dy);
          context.quadraticCurveTo(x+dx+lean*.15,y+dy+length*.6,x+dx+lean,y+dy+length)
       }
    }
    context.stroke()
 }
 const texture=new T.CanvasTexture(canvas);
 texture.channel=1;
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 return texture
}

export function combCoat(geometry,repeats){
 const {position}=geometry.attributes,columns=geometry.userData.columns;
 const uv=new T.BufferAttribute(new Float32Array(2*position.count),2);
 for(let i=0;i<position.count;i++){
    const u=i%(columns+1)/columns,y=position.getY(i)*height/158;
    uv.setXY(i,u*repeats+.046*sin(6*PI*u+1.6*y),y+.05*cos(8*PI*u))
 }
 geometry.setAttribute('uv1',uv)
}

// A close-up coat of short tapered tufts. Sample the actual surface, giving
// large triangles proportionally more strands. No texture or per-frame work.
export function fuzz(geometry,density,length){
 const {position,normal,color}=geometry.attributes,indices=geometry.index.array;
 const points=[],shades=[],normals=[];
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),cross=new T.Vector3();
 const origin=new T.Vector3(),out=new T.Vector3(),width=new T.Vector3(),comb=new T.Vector3();
 const random=seededRandom(13509);
 for(let i=0;i<indices.length;i+=3){
    const ia=indices[i],ib=indices[i+1],ic=indices[i+2];
    a.fromBufferAttribute(position,ia);
    b.fromBufferAttribute(position,ib).sub(a);
    c.fromBufferAttribute(position,ic).sub(a);
    const area=cross.crossVectors(b,c).length()*.5*height*height;
    const count=Math.floor(area*density+random());
    for(let n=0;n<count;n++){
       const r=Math.sqrt(random()),s=r*random();
       origin.copy(a).addScaledVector(b,r-s).addScaledVector(c,s);
       out.fromBufferAttribute(normal,ia).multiplyScalar(1-r)
          .addScaledVector(cross.fromBufferAttribute(normal,ib),r-s)
          .addScaledVector(cross.fromBufferAttribute(normal,ic),s).normalize();
       comb.set(out.x*.5+random()*.65-.325,-1,random()*.5-.25).projectOnPlane(out).normalize();
       width.crossVectors(comb,out).multiplyScalar((.9+random()*1.35)/height);
       const size=(.52+random()*.65)*length/height;
       const value=color.getX(ia)*(.68+random()*.5);
       origin.addScaledVector(out,.2/height);
       for(const edge of [-1,1]){
          points.push(origin.x+edge*width.x,origin.y+edge*width.y,origin.z+edge*width.z);
          shades.push(value,value,value);
          normals.push(out.x,out.y,out.z)
       }
       origin.addScaledVector(out,size*(.21+random()*.42)).addScaledVector(comb,size);
       points.push(origin.x,origin.y,origin.z);
       shades.push(value*1.44,value*1.44,value*1.44);
       normals.push(out.x,out.y,out.z)
    }
 }
 const strands=new T.BufferGeometry();
 strands.setAttribute('position',new T.Float32BufferAttribute(points,3));
 strands.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 strands.setAttribute('color',new T.Float32BufferAttribute(shades,3));
 return strands
}
