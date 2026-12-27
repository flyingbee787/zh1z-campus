const {budgets,controller}=require('../src/quality.js'),A=require('assert/strict')
for(const [w,h,d,t] of [[1920,1080,2,false],[3840,2160,1,false],[1920,1080,1,false],[768,1024,2,true],[844,390,2,true],[390,844,1,true],[800,600,.85,false]]){
 const b=budgets(w,h,d,t)
 const pixels=r=>Math.floor(w*r)*Math.floor(h*r)
 A(pixels(b.auto[0])<=(t?1800000:3700000))
 A(pixels(b.fast)<=(t?1200000:2300000))
 A(pixels(b.low)<=(t?850000:1200000))
 for(let i=1;i<b.auto.length;i++)A(b.auto[i]<b.auto[i-1])
 const c=controller(t,b.auto)
 let time=1,moves=[]
 function run(n,dt,sign){
    for(let j=0;j<n;j++){
       const was=c.ratio
       if(c.move(time+=dt)){A((c.ratio-was)*sign>0);moves.push(pixels(c.ratio))}
    }
 }
 run(60,16.7,1);run(1,1150,-1);run(11,51,-1);A.equal(c.index,0)
 run(270,45,-1);A.equal(c.index,b.auto.length-1)
 run(1400,16.7,1);A.equal(c.index,0)
 run(60,45,-1);A(c.index>0);A(c.idle());A.equal(c.index,0)
 console.log({w,h,d,t,moves})
}
console.log('PASS monotonic lowering, sustained 60Hz recovery, idle, caps')
