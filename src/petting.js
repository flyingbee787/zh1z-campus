import * as T from 'three';

const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const contact=new T.Vector3(),from=new T.Vector3(),turn=new T.Quaternion();

// Keep both soles on the ground as the hips drop. Both costumes have a
// rigid upper arm + forearm, so aim the entire limb from its shoulder.
export function petPose(body,limbs,head,pet){
 const {bend,reach,side,cat,wave}=pet;
 const cow=!!head;
 if(!bend)return;
 const flex=(cow?2.1:1.89)*bend,a=-.51*flex,b=a+flex;
 const ext=.127*Math.cos(a)+.121*Math.cos(b)+(cow?18/1350:.02)*Math.sin(a)-(cow?12/1350:.013)*Math.sin(b);
 body.position.y=.067+ext;
 body.rotation.set((cow?.69:.57)*bend+.018*wave*reach,-side*.065*bend,-side*.06*bend);
 if(head)head.rotation.x=-.14*bend;
 for(const l of limbs){
    const {s,leg,knee,ankle,arm,wrist}=l;
    leg.rotation.x=a;leg.position.y=.044+ext;
    knee.rotation.x=flex;ankle.rotation.x=-b;
    arm.rotation.x-=.48*bend;
    if(s!==side||!reach)continue;
    // Follow the animated head, stroking from the ears toward the neck.
    contact.set(0,.110+(cow?.015:0)+.009*wave,-.017-.046*wave);
    cat.head.localToWorld(contact);
    arm.parent.worldToLocal(contact).sub(arm.position);
    from.copy(wrist.position);
    const scale=T.MathUtils.clamp(contact.length()/from.length(),.87,1.15);
    turn.setFromUnitVectors(from.normalize(),contact.normalize());
    arm.quaternion.slerp(turn,reach);
    arm.scale.setScalar(1+(scale-1)*reach);
    wrist.rotation.x+=(-arm.rotation.x-body.rotation.x-.32)*reach
 }
}

// A hovering partner can meet the hand at shoulder height. Keep the leg
// and saddle poses intact while the hand strokes across her headband.
export function fishPose(limbs,pet){
 if(!pet?.reach)return;
 const {side,reach,head,wave,angle}=pet;
 const {arm,wrist}=limbs.find(l=>l.s===side);
 contact.copy(head);
 contact.x+=Math.cos(angle)*.077*wave;
 contact.z-=Math.sin(angle)*.077*wave;
 contact.y+=.024;
 arm.parent.worldToLocal(contact).sub(arm.position);
 from.copy(wrist.position);
 const scale=T.MathUtils.clamp(contact.length()/from.length(),.88,1.19);
 turn.setFromUnitVectors(from.normalize(),contact.normalize());
 arm.quaternion.slerp(turn,reach);
 arm.scale.setScalar(1+(scale-1)*reach);
 wrist.rotation.x+=(-arm.rotation.x-.34)*reach
}

export function petController(){
 let active=null;
 const heart=document.createElement('div');
 heart.id='catHeart';heart.hidden=true;heart.setAttribute('aria-hidden','true');
 heart.innerHTML='<svg viewBox="0 0 32 30"><path d="M16 28 4 16C-5 6 8 -4 16 6 24 -4 37 6 28 16Z"/></svg>';
 document.body.append(heart);
 const projected=new T.Vector3();
 function stop(){
    if(!active)return;
    active.cat.pet=null;
    active=null;heart.hidden=true
 }
 function start(cat,player,fly){
    const p=player.motor.position,h=cat.at;
    const angle=Math.atan2(h.x-p.x,h.z-p.z);
    // Pick the near hand without driving the camera.
    const side=Math.sin(fly.rotation.y-angle)>=0?1:-1;
    active={cat,side,angle,yaw:angle-side*.35,
       age:0,elapsed:0,bend:0,reach:0,wave:0,arrived:false,strokeTime:0};
    cat.pet=active;cat.waitUntil=0
 }
 function step(player,velocity,dt,photographing=false){
    const a=active;
    if(!a)return;
    a.age+=dt;
    const p=player.motor.position,target=a.cat.at;
    const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
    if(Math.abs(target.y-p.y)>.57||dist>2.1){stop();return}
    if(!a.arrived){
       const gap=dist-(player.character==='niulai'?.48:.545);
       if(Math.abs(gap)>.022&&a.age<1.52){
          const speed=T.MathUtils.clamp(gap/Math.max(.085,dt),-1.15,1.65);
          velocity.set(Math.sin(a.angle)*speed,0,Math.cos(a.angle)*speed);
          return
       }
       if(Math.abs(gap)>.115){stop();return}
       a.arrived=true;
       a.angle=Math.atan2(dx,dz);
       a.yaw=a.angle-a.side*.35
    }
    // Keep stroking while the instant camera is open. Resume the normal
    // finish on close, without locking the lens or rewinding a completed pose.
    const holding=photographing&&a.elapsed<2.35;
    a.elapsed=holding?Math.min(a.elapsed+dt,2.22):a.elapsed+dt;
    const t=a.elapsed;
    if(t>.68)a.strokeTime+=dt;
    a.bend=ease(t,.06,.65)*(1-ease(t,2.43,3.1));
    a.reach=ease(t,.28,.77)*(1-ease(t,2.31,2.72));
    a.wave=-Math.cos(Math.PI*2*a.strokeTime/.69);
    if(t>=3.60)stop()
 }
 function feedback(lens){
    const a=active;
    if(!a||a.elapsed<.86||a.elapsed>2.66){heart.hidden=true;return}
    const f=(a.elapsed-.86)/1.8;
    projected.copy(a.cat.at);projected.y+=.22+.24*f;projected.project(lens);
    heart.hidden=Math.abs(projected.z)>1;
    heart.style.left=(projected.x+1)*50+'%';heart.style.top=(1-projected.y)*50+'%';
    heart.style.opacity=ease(f,0,.1)*(1-ease(f,.69,1));
    heart.style.transform='translate(-50%,-50%) scale('+(1+.1*Math.sin(15*f))+')'
 }
 return {get active(){return active},start,stop,step,feedback}
}
