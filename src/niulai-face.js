import * as T from 'three';
import {grid,height,loft,profile,smooth} from './niulai-mesh.js';

const {abs,cos,hypot,max,PI,sin,sqrt}=Math;
const skull=profile([
 [916,2,103,100],[928,101,151,-6],[950,155,189,-90],
 [995,183,234,-134],[1050,201,221,-173],[1100,209,197,-194],
 [1155,216,181,-207],[1202,214,194,-210],[1244,196,177,-194],
 [1286,161,138,-159],[1320,111,92,-107],[1342,53,42,-55],[1350,1,-4,-6]
]);
const snout=profile([
 [905,1,189,187],[910,54,233,129],[922,91,257,92],
 [946,119,281,98],[969,135,290,96],[980,139,287,95],
 [984,139,287,95],[991,141,300,94],[1014,142,305,98],
 [1039,133,297,108],[1064,112,282,122],[1089,78,256,139],
 [1104,39,238,171],[1109,1,204,202]
]);

function socket(x,y){
 const dx=(abs(x)-98)/70,dy=(y-1162)/39;
 return Math.exp(-1.4*(dx*dx+dy*dy))
}

function forehead(x,y){
 const {width,z,depth}=skull(y);
 const front=sqrt(max(0,1-(x/width)**2));
 return z+depth*front-11*socket(x,y)*front
}

// A rolled rim curves around a hollow, forward-facing inner ear. The reverse
// follows the same perimeter out to the pointed tip swept behind the skull.
function earPoint(angle,radius,depth){
 const u=(1+radius*cos(angle))*.5;
 const thickness=depth*(1-u*u);
 return [158+178*u+thickness*.66,1177+75*u*u-63*radius*sin(angle)*(1.45-u),
         10-147*u+thickness*.75]
}

function addEar(parent,compact,detail,addFur){
 const steps=compact?16:48;
 const inside=grid(steps,compact?5:12,(u,v)=>{
    const a=u*PI*2;
    const shade=(.62+.38*cos(a)*v+.25*sin(a)*v)*(1-.35*v**6);
    return [...earPoint(a,.82*v,-16+39*v**2),new T.Color(0xffaf8b).multiplyScalar(shade+.3)]
 },true);
 const rim=grid(steps,compact?8:20,(u,v)=>{
    const a=u*PI*2;
    const t=v*2;
    const radius=t<1?.82+.18*sin(t*PI/2):cos((t-1)*PI/2);
    const depth=t<1?23+6*sin(PI*t)-22*t*t:1-48*sin((t-1)*PI/2);
    return [...earPoint(a,radius,depth),.72+.28*radius]
 },true);
 parent.add(new T.Mesh(inside,detail));
 addFur(parent,rim,9,3)
}

function addEye(parent,compact,detail){
 const brown=new T.Color(0x935020),dark=new T.Color(0x301508);
 const eye=grid(compact?26:80,compact?9:26,(u,v)=>{
    const t=2*u-1,x=103+50*t;
    const span=sqrt(1-t*t);
    const y=1146+4*t+span*(v*34-9);
    const bulge=span*(4+9*4*v*(1-v));
    const z=forehead(x,y)+2+bulge;
    const dx=x-99,dy=y-1155,r=hypot(dx,dy);
    const color=new T.Color(0xfffafa);
    if(r<26){
       const striation=sin(46*Math.atan2(dy,dx)+.15*r);
       color.copy(brown).lerp(dark,.18+.11*striation+.68*smooth(19,26,r));
       color.lerp(new T.Color(0x110a0a),1-smooth(9,11,r))
    }
    color.multiplyScalar((1-.64*smooth(.64,1,v))*(1-.29*t*t));
    if(hypot(dx-6,dy-5)<3.6)color.setHex(0xfff6e7);
    return [x,y-1154,z,color]
 });
 const lid=grid(compact?16:38,3,(u,v)=>{
    const t=2*u-1,x=103+51*t;
    const y=1146+4*t+sqrt(1-t*t)*(24+v*5);
    return [x,y-1154,forehead(x,y)+2+(1-v)*5,new T.Color(0x602709)]
 });
 const eyes=new T.Group();
 eyes.position.y=1154/height;
 eyes.add(new T.Mesh(eye,detail),new T.Mesh(lid,detail));
 const brow=grid(compact?7:14,compact?12:28,(u,v)=>{
    const a=u*2*PI,x=46+115*v;
    const radius=9*sin(v**.8*PI)**.46*(1-.39*v);
    const y=1203+21*v+6*sin(PI*v)-radius*sin(a);
    const z=forehead(x,y)+4+radius*cos(a);
    return [x,y,z,new T.Color(0x482313).multiplyScalar(.76+.29*v+.12*cos(a))]
 },true);
 const eyebrow=new T.Mesh(brow,detail);
 parent.add(eyes,eyebrow);
 return {eyes,eyebrow}
}

function muzzle(x,y,z,angle){
 const front=max(0,cos(angle));
 const color=new T.Color(0xffb398);
 if(y<982)color.lerp(new T.Color(0xf0b776),max(smooth(.35,.62,front),1-smooth(943,981,y)));
 const curve=11*(1-front)*smooth(905,965,y)*(1-smooth(995,1109,y));
 if(front>0){
    // The two nostrils are concave, with a rounded lip above each opening.
    const side=(abs(x)-75)/23;
    const vertical=(y-1058+12*side+5*side*side)/11;
    const r=hypot(side,vertical);
    const hollow=1-smooth(.35,1.1,r);
    const rim=Math.exp(-18*(r-1.17)**2)*smooth(0,.6,vertical);
    z+=4*rim-15*hollow;
    y+=2*rim-5*hollow;
    color.lerp(new T.Color(0x763323),hollow*(.80+.18*vertical));
    const lip=Math.exp(-(((y-982)/6)**2))*smooth(.40,.7,front);
    color.multiplyScalar(1-.23*lip);
 }
 return [x,y+curve,z,color]
}

function addMuzzle(parent,compact,detail){
 const columns=compact?42:144;
 const nose=loft(snout,984,1109,columns,compact?20:62,muzzle);
 const chin=loft(snout,905,980,columns,compact?10:24,muzzle);
 const innerMouth=grid(columns,8,(u,v)=>{
    const angle=(u*2-1)*PI,front=max(0,cos(angle));
    const [x,y,z]=muzzle(139*sin(angle),980+4*v,191+96*cos(angle),angle);
    const color=new T.Color(0xffb398).lerp(new T.Color(0x481b14),smooth(.44,.59,front));
    color.lerp(new T.Color(0xd16963),smooth(.83,1,front)*(1-smooth(.19,.38,v)));
    return [x,y,z-3*sin(PI*v),color]
 },true);
 // Keep the lower lip and the inside of the mouth joined as the jaw drops.
 function jaw(geometry,inside){
    const {position,uv}=geometry.attributes;
    const open=position.clone();
    for(let i=0;i<position.count;i++){
       const front=cos((uv.getX(i)*2-1)*PI);
       const weight=inside?1-uv.getY(i):smooth(890,980,position.getY(i)*height);
       const gap=weight*smooth(.42,1,front);
       open.setY(i,position.getY(i)-gap*46/height);
       open.setZ(i,position.getZ(i)-gap*8/height)
    }
    geometry.morphAttributes.position=[open];
    const part=new T.Mesh(geometry,detail);
    parent.add(part);return part
 }
 parent.add(new T.Mesh(nose,detail));
 const lower=jaw(chin,false),mouth=jaw(innerMouth,true);
 return amount=>{lower.morphTargetInfluences[0]=mouth.morphTargetInfluences[0]=amount}
}

export function addFace(parent,compact,detail,addFur){
 const head=loft(skull,916,1350,compact?32:88,compact?24:60,(x,y,z,a)=>{
    const front=max(0,cos(a));
    const hollow=socket(x,y)*front;
    const chinShadow=1-smooth(925,1080,y);
    return [x,y,z-11*hollow,1-.46*hollow-.34*chinShadow]
 });
 addFur(parent,head,13,8);
 const jaw=addMuzzle(parent,compact,detail);
 const sides=[];
 for(const sign of [-1,1]){
    const half=new T.Group();
    half.scale.x=sign;parent.add(half);
    addEar(half,compact,detail,addFur);
    sides.push(addEye(half,compact,detail))
 }
 return (blink,open,reach)=>{
    jaw(open);
    for(const {eyes,eyebrow} of sides){
       eyes.scale.y=(1-.94*blink)*(1-.24*open);
       eyebrow.position.y=(6*reach+6*open)/height
    }
 }
}
