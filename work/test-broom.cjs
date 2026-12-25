const assert=require('node:assert/strict');
const {createMotor}=require('../src/motor.js');
const config=require('../src/player.json');
for(const hz of [10,30,60,120]){
 let ceiling=200,wall=150;
 const motor=createMotor({
   slide:(a,b)=>{b.x=Math.min(wall,b.x)},
   ceiling:()=>ceiling,ground:()=>0,killY:-6
 },config);
 const p=motor.position,m=motor.state;
 function hold(time,x=0,y=0,z=0){
   for(let i=0;i<time*hz;i++)motor.step({x,y,z},1/hz)
 }
 motor.ride(true);hold(2);assert(m.air&&m.riding&&!motor.jump());
 const h=p.y;assert(h>1&&h<2);hold(2);assert.equal(p.y,h);
 ceiling=3;hold(1,0,10);assert(Math.abs(p.y+config.height-3)<.001);
 wall=3;hold(1,21,0,0);assert.equal(p.x,3);
 ceiling=200;hold(14,0,10);assert.equal(p.y,100);
 hold(1,0,0,-21);assert(p.z<-18);
 hold(13,0,-10);assert(Math.abs(p.y-.08)<.001&&m.riding);
 hold(2,0,7);motor.ride(false);hold(2);
 assert(!m.riding&&!m.air&&p.y===0);assert(motor.jump());hold(1);assert.equal(p.y,0);
 motor.ride(true);motor.reset();assert(!m.riding&&!m.air);
}
console.log('PASS broom: hover, low ceiling, wall, altitude, acceleration, descent, dismount, jump and reset at 10–120 Hz');
