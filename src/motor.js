// Gameplay only. Right-handed Y up, metres and seconds. No scene graph,
// campus ids, camera, navigation or DOM. Coordinates are plain {x,y,z}.
export function createMotor(world,config){
 const position={x:0,y:0,z:0},next={...position};
 const state={};
 const c=config;
 function reset(){
    Object.assign(state,{vy:0,air:false,landing:0,floor:position.y,dx:0,dz:0})
 }
 function jump(){
    if(state.air)return false;
    state.vy=c.jumpSpeed;state.air=true;state.landing=0;return true
 }
 function advance(p,m,dx,dz,dt){
    const n=Math.max(1,Math.ceil(Math.max(Math.hypot(dx,dz)/(c.radius*.4),dt*90,Math.abs(m.vy)*dt/.1)));
    const h=dt/n;
    for(let j=0;j<n;j++){
       next.x=p.x+dx/n;next.y=p.y;next.z=p.z+dz/n;
       if(dx||dz)world.slide(p,next,m.air,c);
       // Probe at least as high as the ankle used by slide. A tread that
       // just cleared the ankle must still be visible to the landing ray.
       const y=world.ground(next,m.air?c.airClearance:c.stepUp);
       if(!m.air&&y>=p.y-c.stepDown){
          next.y=y
       }else{
          m.air=true;
          const dy=m.vy*h-.5*c.gravity*h*h;
          m.vy-=c.gravity*h;
          next.y+=dy;
          if(dy>0){
             const ceiling=world.ceiling(next,p.y+c.height-c.ceilingProbeInset,dy+c.ceilingProbeInset+.10);
             if(next.y+c.height-.01>ceiling){
                next.y=Math.max(p.y,ceiling-c.height+.01);m.vy=0
             }
          }
          if(m.vy<=0&&next.y<=y+.002){
             next.y=y;m.air=false;m.vy=0;m.landing=c.landingTime
          }
       }
       p.x=next.x;p.y=next.y;p.z=next.z;m.floor=y;
       if(p.y<world.killY)break
    }
 }
 function step(velocity,dt){
    if(!state.air||velocity.x||velocity.z){
       state.dx=velocity.x;state.dz=velocity.z
    }
    state.landing=Math.max(0,state.landing-dt);
    advance(position,state,state.dx*dt,state.dz*dt,dt);
    return position
 }
 function speed(indoors,fast){
    return indoors?(fast?c.indoorRun:c.indoorWalk):(fast?c.runSpeed:c.walkSpeed)
 }
 reset();
 return {position,state,config:c,reset,jump,step,speed,advance,get fallen(){return position.y<world.killY}}
}
