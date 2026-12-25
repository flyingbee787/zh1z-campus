const assert=require('node:assert/strict'),T=require('three'),fs=require('node:fs')
const {createMotor}=require('../src/motor.js')
const {thirdPerson}=Function('require','module',require('esbuild').transformSync(fs.readFileSync('src/follow.js','utf8'),{format:'cjs'}).code+';return module.exports')(require,{})
let time=100
Object.defineProperty(globalThis,'performance',{value:{now:()=>time}})
const world={ground:()=>0,ceiling:()=>100,distance:(_,__,d)=>d,slide:(a,b)=>{b.z=Math.max(wall,b.z)}}
let wall=-300,ride
const motor=createMotor(world,require('../src/player.json'))
const player=thirdPerson(new T.Scene(),{world,motor,actor:{root:new T.Group(),light(){},pose(...args){ride=args.at(-1)}}})
const visit={},focus=new T.PerspectiveCamera()
motor.ride(true)
function draw(ms){time+=ms;return player.view(visit,focus,false).fov}
function run(speed,ms){
 let fovs=[]
 for(let i=0,t=0;t<ms;i++){
   const d=[17,33,16,20,14][i%5];t+=d
   motor.step({x:0,y:0,z:-speed},d/1000)
   fovs.push(draw(d-4),draw(4))
 }
 return fovs
}
run(0,500)
const up=run(21,1400)
assert(up.every((f,i)=>!i||f>=up[i-1]-1e-8))
assert(up.at(-1)>67.99&&ride.speed>.999)
for(const d of [8,31,44,6,11]){assert(draw(d)>67.99&&ride.speed>.999)}
const down=run(10,1400)
assert(down.every((f,i)=>!i||f<=down[i-1]+1e-8))
wall=motor.position.z
assert.equal(run(21,1000).at(-1),58)
assert.equal(ride.speed,0)
console.log('PASS: smooth boost/release, independent redraws and stationary wall contact')
