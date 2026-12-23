const assert=require('node:assert/strict'),path=require('node:path');
const {load,bundle}=require('../src/map-export.cjs');
const {api,inputs}=bundle("export * from './motor.js'");
assert.deepEqual(inputs.filter(k=>!k.startsWith('<')).map(k=>path.basename(k)),['motor.js']);
const config=require('../src/player.json');
const simulator=(base,wall)=>({
 killY:base-5,ground:()=>base,ceiling:()=>Infinity,
 slide(p,q,air,c){q.x=Math.min(q.x,wall-c.radius)}
});
for(const [base,wall] of [[0,5],[21,2]]){
 const motor=api.createMotor(simulator(base,wall),config);
 const p=motor.position;p.y=base;
 assert.equal(motor.jump(),true);assert.equal(motor.jump(),false);
 let peak=0;
 for(let j=0;j<120;j++){
    motor.step({x:motor.speed(false,false),z:0},1/60);
    peak=Math.max(peak,p.y-base)
 }
 assert(Math.abs(peak-config.jumpSpeed**2/(2*config.gravity))<.002);
 assert.equal(p.y,base);assert.equal(motor.state.air,false);
 assert.equal(p.x,wall-config.radius);
 p.y=base-10;assert(motor.fallen);
}
const {resolveStarts,mapSpec,points,layout,rooms,starts,toWorld,toMap}=load();
const positions=ps=>resolveStarts(mapSpec,ps,layout.cores,rooms,layout.entrances);
const reversed=positions([...points].reverse());
const published=require('../output/campus.map.json');
assert.equal(published.mapId,mapSpec.id);
assert.deepEqual(published.quick,mapSpec.quick);
assert.equal(Object.keys(published.anchors).length,starts.size);
for(const [id,s] of starts){
 const swapped=reversed.get(id);
 assert.deepEqual(s.position,swapped.position);
 assert.deepEqual(s.look,swapped.look);
 assert.deepEqual(toMap(toWorld(s.position)),s.position);
 const {x,y,z}=toWorld(s.position);
 const a=published.anchors[id].position;
 assert(Math.hypot(x-a[0],y-a[1],z-a[2])<.00001);
 if(s.dest?.startsWith('p'))assert.equal(points[+s.dest.slice(1)].name,[...points].reverse()[+swapped.dest.slice(1)].name)
}
const places=structuredClone(points),gate=places.find(t=>t.name==='南门');
gate.p[0]+=5;
assert.equal(positions(places).get('gate').position[0],starts.get('gate').position[0]+5);
assert.throws(()=>positions(places.filter(p=>p!==gate)),/Missing map anchor/);
console.log('PASS: map-free motor, two mock worlds, shuffled landmarks, updated/deleted gate,',starts.size,'map anchor round trips');
