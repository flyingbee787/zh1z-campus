import * as T from 'three';

export const midnight=Date.parse('2027-01-01T00:00:00+08:00');
// Beijing time, Dec 31 at 18:00 through Jan 1 at 06:30 (exclusive).
export const isNewYearEve=t=>t>=midnight-6*3600000&&t<midnight+6.5*3600000;
export const countdown=t=>Math.max(0,Math.ceil((midnight-t)/1000));
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
const gold=0xffbd48;
const palette=[[0xff364b,0xffb473],[0x38e3da,0x96c9ff],[0xffad36,0xffed96],[0xff65b0,0xc494ff],[0x7297ff,0x58edff],[0xff8741,0xffe5af]];
const color=new T.Color();
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function makeClock(){
 const canvas=document.createElement('canvas');
 canvas.width=1536;canvas.height=512;
 const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;
 const mat=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,fog:false,toneMapped:false});
 const text=new T.Sprite(mat);
 text.name='跨年倒计时';text.renderOrder=24002;
 let last=-1;
 function paint(sec){
    if(sec===last)return;
    last=sec;
    const two=x=>('0'+x).slice(-2);
    const clock=[two(Math.floor(sec/3600)%24),two(Math.floor(sec/60)%60),two(sec%60)].join(':');
    const final=sec<=10;
    const title=sec===0?'新 年 快 乐':sec>=86400?'距  2 0 2 7  年  还 有  '+Math.floor(sec/86400)+'  天':'迎 接   2 0 2 7';
    const digits=sec===0?'2027':final?String(sec):clock;
    ctx.clearRect(0,0,1536,512);ctx.save();
    ctx.translate(768,253);ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.save();
    ctx.scale(sec>0&&final ? .88 : 2.32,1);
    const shade=ctx.createRadialGradient(0,0,72,0,0,262);
    shade.addColorStop(0,'rgba(15,15,38,.62)');shade.addColorStop(.7,'rgba(15,15,38,.38)');shade.addColorStop(1,'rgba(15,15,38,0)');
    ctx.fillStyle=shade;ctx.fillRect(-262,-262,524,524);
    ctx.restore();
    const grad=ctx.createLinearGradient(0,-90,0,135);
    grad.addColorStop(0,'#fffef1');grad.addColorStop(.5,'#ffebaa');grad.addColorStop(1,'#ffad48');
    function shine(x,y,r){
       ctx.beginPath();for(let i=0;i<8;i++){let h=i%2?r*.24:r;ctx.lineTo(x+h*cos(i*tau/8),y+h*sin(i*tau/8)*1.38)}
       ctx.closePath();ctx.fill()
    }
    ctx.shadowColor='#ff7b24';ctx.shadowBlur=22;ctx.fillStyle='#ffe6a2';
    ctx.font='600 73px "Microsoft YaHei", sans-serif';
    ctx.fillText(title,0,-154);
    const l=ctx.measureText(title).width/2+60;
    for(const side of [-1,1]){
       shine(side*l,-154,17);
       let beam=ctx.createLinearGradient(side*(l+32),0,side*638,0);
       beam.addColorStop(0,'#ffdf87');beam.addColorStop(1,'#ffbd4d00');
       ctx.fillStyle=beam;ctx.fillRect(side*(l+32),-156,side*(606-l),4);
       ctx.fillStyle='#ffe9a7';
    }
    ctx.font=final?'bold 316px Georgia,serif':'bold 257px Georgia,serif';
    ctx.fillStyle=grad;ctx.lineWidth=4;ctx.strokeStyle='#603110bb';
    for(let k=0;k<2;k++){
       ctx.shadowBlur=k?8:34;
       if(!k)ctx.strokeText(digits,0,53);
       ctx.fillText(digits,0,53)
    }
    ctx.shadowBlur=14;ctx.fillStyle='#ffdf85';shine(0,211,13);
    for(const i of [-1,1])for(let j=1;j<=8;j++){
       ctx.globalAlpha=1-j*.096;ctx.beginPath();ctx.arc(i*j*23,211,4,0,tau);ctx.fill()
    }
    ctx.restore();tex.needsUpdate=true
 }
 return {text,paint,dispose(){tex.dispose();mat.dispose()}}
}

// One batch per venue. Sample a deterministic trajectory for each spark and
// the points of its trail so that an idle tab can resume without simulating missed frames.
function fireworks(group,site){
 const max=24000,geo=new T.BufferGeometry(),pos=new Float32Array(max*3),rgba=new Float32Array(max*4);
 const points=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
 const lights=new T.BufferAttribute(rgba,4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',points);geo.setAttribute('spark',lights);
 const mat=new T.ShaderMaterial({
    uniforms:{pixels:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
     attribute vec4 spark;
     uniform float pixels;
     varying vec3 c;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*p;
       float d=spark.w*pixels/max(1.,-p.z);
       gl_PointSize=clamp(d,1.45,78.);
       c=spark.xyz*min(1.,d*.68);
     }`,
    fragmentShader:`
     varying vec3 c;
     void main(){
       vec2 v=gl_PointCoord*2.-1.;
       float r=dot(v,v);
       float v1=exp(-r*7.)*.44+exp(-r*35.)*1.15+.105*max(0.,1.-r);
       gl_FragColor=vec4(c*v1,1.);
     }`
 });
 const cloud=new T.Points(geo,mat);
 cloud.frustumCulled=false;cloud.name='礼花';cloud.renderOrder=24000;group.add(cloud);
 let n=0,spread=1;
 function dot(x,y,z,r,g,b,d,power){
    if(n>=max||power<=.004||y<.4)return;
    let i=n*3;pos[i]=x;pos[i+1]=y;pos[i+2]=z;
    i=n++*4;rgba[i]=r*power;rgba[i+1]=g*power;rgba[i+2]=b*power;rgba[i+3]=d
 }
 function shell(k,t,low,extra){
    const rand=random((k*7907+2581+site*677+extra*3212)|0);
    const side=(k&1)?-1:1;
    const x=side*(11+rand()*6)*spread,h=23+rand()*8+(extra?5:0),z=rand()*7-4;
    const type=((k+site*5+extra)%7+7)%7;
    const shades=palette[((k+site*3+extra*2)%6+6)%6];
    const duration=1.08;
    if(t<0||t>4.55)return;
    if(t<duration+.45){
       for(let j=0;j<52;j++){
          const f=(t-j*.009)/duration;
          if(f<0||f>1)continue;
          const r=j*.003;
          dot(x*(.34+.66*f)+sin(j*8)*r,1.1+(h-1.1)*f*(1.52-.52*f),z*f+cos(j*8)*r,1,.63,.19,j===0?1.4:.37,2.1*(1-j/52))
       }
    }
    const a=t-duration;if(a<=0)return;
    const intensity=Math.exp(-a*6);
    dot(x,h,z,1,.68,.25,6,1.8*intensity);
    const count=low?68:138,steps=low?7:16;
    for(let i=0;i<count;i++){
       const ring=type===2||type===5,willow=type===3||type===6;
       const theta=i*2.39996323+k*.6;
       const u=rand()*2-1,len=Math.sqrt(1-u*u);
       const scale=(willow?8:9.7)*(.75+.25*spread)*(ring?1:.7+.42*rand())*(i%4===0?.58:1);
       let dx=scale*cos(theta)*len,dy=scale*u,dz=scale*sin(theta)*len;
       if(ring){dx=scale*cos(theta);dy=scale*sin(theta);dz=dx*.25*sin(k)+dy*.3}
       const life=(willow?2.55:1.7)+rand()*.75,tw=rand()*tau;
       if(a>life)continue;
       const fade=Math.min(1,(life-a)*1.7);
       const twinkle=a>1.04?.58+.42*sin(tw+a*24):1;
       color.setHex(willow?gold:shades[i%4===0?1:0]);
       const gain=fade*(.8+twinkle*.45);
       for(let j=0;j<steps;j++){
          const q=j/steps,age=a-q*(willow?.81:.48);
          if(age<=0)break;
          const r=1.19*(1-Math.exp(-age*1.54));
          const white=j===0?.32*twinkle:0;
          dot(x+dx*r+age*.52,h+dy*r-(willow?3.02:2.12)*age*age,z+dz*r,
              color.r+white,color.g+white,color.b+white,
              j===0?.86:.45-.2*q,gain*(j===0?1.45:(1-q)*.88))
       }
    }
 }
 return (time,low,pixels,aspect)=>{
    spread=Math.min(1,Math.max(.53,aspect));n=0;mat.uniforms.pixels.value=pixels;
    const t=time+site*.62;
    const k=Math.floor(t/1.09);
    for(let i=k;i>=k-3;i--)shell(i,t-1.09*i,low,0);
    if(time>-1.08&&time<16){
       const m=Math.floor((time+1.08)/.84);
       for(let j=m;j>=Math.max(0,m-5);j--)shell(j,time+1.08-j*.84,low,1)
    }
    geo.setDrawRange(0,n);
    for(const a of [points,lights]){
       a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
    }
 }
}

// Surveyed in the V1.59 GLB, Three.js world coordinates (Y up).
// Each lamp belongs to a fixed bracket or the actual soffit of an arch.
export function hangPoints(spring){
 const mounts=[];
 if(spring){
    // Three centre lines on the courtyard facade. Move 24 cm inside the arch.
    const arches=[[-106.746,-194.912],[-100.615,-197.525],[-94.483,-200.137]];
    for(const [i,[x,z]] of arches.entries()){
       for(const k of [-1.48,0,1.48]){
          const h=k===0?9.35:i===1?9.144:9.061;
          const top=new T.Vector3(x+.92*k-.392*.24,h,z-.392*k-.92*.24);
          mounts.push({top,radius:k===0 ? .63 : .434,cord:k===0 ? .61 : .36})
       }
    }
 }else{
    // The curved beam starts at -132.926°, radius 18.92 m, above the arcade.
    for(let bay=0;bay<13;bay++){
       const a=T.MathUtils.degToRad(-132.926+(bay+.5)*13.214);
       const wall=new T.Vector3(-94+18.92*cos(a),3.48,160+18.92*sin(a));
       const outward=new T.Vector3(-cos(a),0,-sin(a));
       const top=wall.clone().addScaledVector(outward,.66);
       mounts.push({top,wall,outward,radius:.415,cord:.21})
    }
 }
 return mounts
}

// Ribbed silk body, caps, silk knot and fringe in a single reusable mesh.
function silk(){
 const profile=[[-1.72,.086,0xbf1311],[-1.25,.054,0xff4922],[-1.22,.095,0xffcd55],
    [-1.14,.082,0xffac32],[-1.11,.047,0xbf1010],[-1.03,.046,0xc61c0c],
    [-1.025,.35,0xec9b25],[-.94,.37,0xffdf77],[-.924,.38,0xa81912]];
 for(let i=-10;i<=10;i++){
    const y=i*.09;
    const c=new T.Color(i===-8||i===8?0xffbd47:0xff4c14);
    if(Math.abs(i)!==8)c.lerp(new T.Color(0xb8040b),Math.pow(Math.abs(y),1.12));
    profile.push([y,Math.sqrt(1-y*y),c.getHex()])
 }
 profile.push([.924,.38,0x9e130c],[.94,.37,0xffe67f],[1.025,.35,0xe89b24],[1.03,0,0xd9851e]);
 const xyz=[],rgb=[],index=[],segments=40;
 for(const [j,[y,r,tint]] of profile.entries()){
    for(let i=0;i<segments;i++){
       const a=tau*i/segments,b=i%4===0&&Math.abs(y)<=.9;
       const rr=r*(b ? .95 : 1);
       xyz.push(rr*cos(a),y,rr*sin(a));
       color.setHex(tint).multiplyScalar(b ? .68 : 1);rgb.push(color.r,color.g,color.b);
       if(!j)continue;
       const u=j*segments+i,v=j*segments+(i+1)%segments;
       index.push(u-segments,u,v,v,v-segments,u-segments)
    }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(index);return geo
}
function lanterns(group,spring){
 const mounts=hangPoints(spring),hardware=[],dummy=new T.Object3D();
 const body=new T.InstancedMesh(silk(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide}),mounts.length);
 const down=(p,h)=>new T.Vector3(p.x,p.y-h,p.z);
 function rod(start,end,radius,tint){hardware.push([start,end,radius,tint])}
 for(const [i,{top,wall,outward,radius,cord}] of mounts.entries()){
    if(wall){
       const at=t=>wall.clone().addScaledVector(outward,t);
       rod(at(-.055),at(.76),.044,0xe9ad52);
       rod(at(.73),at(.81),.066,0xffcf68);
       rod(down(at(-.03),.255),at(.445),.029,0xbc772e);
       rod(down(at(.01),.29),down(at(.01),-.066),.063,0x9a501c)
    }else{
       rod(down(top,-.055),down(top,.065),.12,0xd99328)
    }
    rod(top,down(top,cord+.035),.023,0xffc558);
    const pivot=down(top,cord+radius*1.025);
    dummy.position.copy(pivot).sub(group.position);
    dummy.scale.setScalar(radius);dummy.updateMatrix();body.setMatrixAt(i,dummy.matrix)
 }
 const rails=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),new T.MeshBasicMaterial({toneMapped:false}),hardware.length);
 const up=new T.Vector3(0,1,0);
 for(const [i,[start,end,r,c]] of hardware.entries()){
    dummy.position.lerpVectors(start,end,.5).sub(group.position);
    dummy.quaternion.setFromUnitVectors(up,end.clone().sub(start).normalize());
    dummy.scale.set(r,start.distanceTo(end),r);dummy.updateMatrix();
    rails.setMatrixAt(i,dummy.matrix);rails.setColorAt(i,color.setHex(c))
 }
 const lamps=new T.Group();lamps.name=spring?'三拱门 · 檐下宫灯':'胜券广场 · 环廊挑灯';
 body.name='红灯笼';rails.name='固定支架与吊绳';
 lamps.add(body,rails);group.add(lamps);return lamps
}

export function newYearScene(scene,renderer,now){
 const clock=makeClock(),toward=new T.Vector3();
 const sites=[160,-182].map((z,i)=>{
    const group=new T.Group();
    group.name=i?'创美泉 · 新年':'胜券广场 · 新年';
    group.position.set(-94,0,z);
    scene.add(group);
    return {group,fire:fireworks(group,i),lamps:lanterns(group,i===1)}
 });
 scene.add(clock.text);
 const matrix=new T.Matrix4(),frustum=new T.Frustum();
 const bounds=sites.map(({group})=>new T.Sphere(group.position.clone().setY(19),36));
 const small=matchMedia('(pointer:coarse)').matches;
 return {
   update(camera,skip,low){
      const ms=now(),sec=countdown(ms),time=(ms-midnight)/1000;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      let active=false,nearest=Infinity;
      clock.text.visible=false;
      for(let j=0;j<sites.length;j++){
         const {group,fire,lamps}=sites[j],distance=group.position.distanceTo(camera.position);
         group.visible=!skip&&distance<310&&frustum.intersectsSphere(bounds[j]);
         if(!group.visible)continue;
         active=true;
         const light=small||low||distance>100;
         fire(time,light,renderer.domElement.height*.5*camera.projectionMatrix.elements[5],camera.aspect);
         lamps.visible=distance<115;
         if(distance>210||distance>=nearest)continue;
         nearest=distance;
         const p=clock.text.position.copy(group.position);
         toward.subVectors(group.position,camera.position);toward.y=0;
         if(toward.lengthSq()<.02)camera.getWorldDirection(toward).setY(0);
         toward.normalize();
         p.addScaledVector(toward,17);p.y=27;
         const width=Math.min(34,Math.max(12,p.distanceTo(camera.position)*.61))*Math.min(1,camera.aspect*1.58);
         clock.text.scale.set(width,width/3,1);
         clock.text.visible=true;
      }
      if(clock.text.visible)clock.paint(sec);
      return active
   },
   dispose(){
      for(const {group} of sites){
         group.removeFromParent();
         group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
      }
      clock.text.removeFromParent();clock.dispose()
   }
 }
}
