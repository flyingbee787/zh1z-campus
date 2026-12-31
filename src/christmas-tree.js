import * as T from 'three';

// Local preview decoration. Batch the foliage, snow, garlands and ornaments
// into one vertex-coloured mesh and animate the lights and star separately.
export function christmasTree(){
 const root=new T.Group();
 root.position.set(-94,.195,-182);
 const TAU=2*Math.PI,point=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
 const vertices=[],colors=[],color=new T.Color();
 function tri(a,b,c,hex){
    vertices.push(...a,...b,...c);
    color.setHex(hex);
    for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
 }
 function band(lower,upper,shade){
    for(let i=0;i<lower.length;i++){
       const n=(i+1)%lower.length,col=shade[i%shade.length];
       tri(lower[i],upper[i],lower[n],col);
       tri(upper[i],upper[n],lower[n],col)
    }
 }
 function gem([x,y,z],r,c,n){
    const ring=Array.from({length:n},(_,i)=>[x+r*Math.cos(TAU*i/n),y,z+r*Math.sin(TAU*i/n)]);
    for(let i=0;i<n;i++){
       const j=(i+1)%n;
       tri(ring[i],ring[j],[x,y-r,z],c);
       tri(ring[j],ring[i],[x,y+r,z],c)
    }
 }
 function finish(name,glow=0){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const material=new T.MeshStandardMaterial({vertexColors:true,emissive:glow,roughness:.56,side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;root.add(mesh);vertices.length=colors.length=0;
 }
 const gold=0xffbc42,ivory=0xffefc5,red=0xce173d,bulbs=[];
 const ring=(r,y)=>Array.from({length:24},(_,i)=>point(TAU*i/24,r,y));
 band(ring(.52,0),ring(.45,2),[0x704334,0x62352a]);
 const tiers=[[1.3,3.37,2.65],[2.56,2.91,2.6],[3.82,2.47,2.53],[5,1.97,2.5],[6.17,1.53,2.28],[7.25,1.08,2.17]];
 for(const [k,[y,r,h]] of tiers.entries()){
    const n=40-k*4,layers=[[],[],[],[],[]];
    for(let i=0;i<n;i++){
       const a=TAU*i/n+.31*k,tip=i%2,R=r*(.89+.11*tip+.028*Math.sin(13*i+k)),Y=y-.24*tip+.075*Math.sin(i*4+k);
       layers[0].push(point(a,.18,y+.23));
       layers[1].push(point(a,R,Y));
       layers[2].push(point(a,R*.91,Y+.26+.095*tip));
       layers[3].push(point(a,R*.765,Y+.54));
       layers[4].push(point(a,k===5?.055:r*.31,y+h))
    }
    band(layers[0],layers[1],[0x10372e]);
    band(layers[1],layers[2],[0x135342,0x12634f,0x145c41]);
    band(layers[2],layers[3],[0xf4fcff,0xd1e9f3,0xe6f6fc]);
    band(layers[3],layers[4],[0x157052,0x0d523e,0x25805d,0x166348]);
    const lower=[],upper=[],count=8*(10-k);
    for(let i=0;i<count;i++){
       const a=TAU*i/count+.31*k,t=(1-Math.cos(i*Math.PI/4))*.5;
       const radius=r*(.70+.27*t),height=y+.97-.84*t;
       lower.push(point(a,radius,height));upper.push(point(a,radius-.024,height+.07));
       if(i%2===0)bulbs.push(point(a,radius+.057,height+.012));
       if(i%8===4)gem(point(a,radius,height-.218),.145-.008*k,[red,gold,0x49cdd0,ivory][(Math.floor(i/8)+k)%4],7)
    }
    band(lower,upper,[gold])
 }
 finish('ChristmasTree');
 const lightColors=[0xffbe42,0xff272e,0xffe699,0x2edfc8,0xffb228,0xf82b57];
 bulbs.forEach((p,i)=>gem(p,.089,lightColors[i%6],4));
 finish('ChristmasLights',0xa76327);
 const star=(x,y,z)=>[x*Math.cos(.403)-z*Math.sin(.403),9.78+y,x*Math.sin(.403)+z*Math.cos(.403)];
 const rim=Array.from({length:10},(_,i)=>{
    const r=i%2?.368:.82;
    return star(r*Math.sin(i*Math.PI/5),r*Math.cos(i*Math.PI/5),0)
 });
 for(let i=0;i<10;i++)for(const side of [-1,1]){
    tri(rim[i],rim[(i+1)%10],star(0,0,side*.27),i%2?gold:ivory)
 }
 finish('ChristmasStar',0xe09631);
 for(let i=0;i<14;i++){
    const a=TAU*i/14+.13,[x,,z]=point(a,2.31+.32*(i%2),0);
    const box=(w,d,y,h,c)=>{
       const corners=level=>[[-w,-d],[-w,d],[w,d],[w,-d]].map(([u,v])=>[x+u*Math.cos(a)-v*Math.sin(a),level,z+v*Math.cos(a)+u*Math.sin(a)]);
       const top=corners(y+h);
       band(corners(y),top,[c]);
       tri(top[0],top[1],top[2],c);tri(top[0],top[2],top[3],c);
    };
    const w=.34+.06*Math.cos(5*i),h=.53+.16*Math.sin(4*i),c=[red,0x148184,0x912044,0x16705b][i%4];
    box(w,w*.86,0,h,c);box(w+.02,w*.86+.02,h-.12,.12,c);
    box(.054,w*.86+.03,0,h+.008,ivory);box(w+.03,.055,0,h+.012,gold);
    gem([x,h+.08,z],.135,gold,6);
 }
 finish('ChristmasGifts');
 return root
}
