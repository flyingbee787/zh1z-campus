// Headless map adapter, shared by the offline builder and the migration tests.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('../work/node_modules/esbuild');
function bundle(contents){
 const result=esbuild.buildSync({stdin:{contents,resolveDir:__dirname},bundle:true,platform:'node',write:false,metafile:true});
 const mod={exports:{}};
 new Function('module','exports',result.outputFiles[0].text)(mod,mod.exports);
 return {api:mod.exports,inputs:Object.keys(result.metafile.inputs)}
}
const load=()=>bundle("export * from './campus.js'; export * from './campus-data.js'; export {places as points} from './outdoors.js';").api;
const hash=buf=>crypto.createHash('sha256').update(buf).digest('hex');
// Preserve files without a final newline. CRLF and LF checkouts share a revision.
const sourceHash=name=>hash(fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n'));
function mapExport(model){
 const {mapSpec,starts,toWorld,field,rooms,layout,plan}=load();
 const xyz=p=>{
    const {x,y,z}=toWorld(p);
    if(![x,y,z].every(Number.isFinite))throw Error('Invalid map anchor');
    return [x,y,z].map(q=>Number(q.toFixed(5)))
 };
 const geometry=mapSpec.geometry;
 if(model.toString('ascii',0,4)!=='glTF'||model.readUInt32LE(8)!==model.length)throw Error('Invalid GLB');
 if(field.runs.reduce((s,v,i)=>i%2?s:s+v,0)!==field.w*field.h)throw Error('Bad ground grid');
 if(rooms.some(r=>plan.state[[r.block,r.floor,...r.centre.slice(0,2).map(n=>Math.round(10*n))].join('/')]==null))throw Error('Regenerate night.json');
 const meta=JSON.parse(model.subarray(20,20+model.readUInt32LE(12)).toString());
 const count=k=>meta.nodes.reduce((s,n)=>s+(n.extras?.[k]||0),0);
 if(count('classroom_bays')+count('sleep_bays')!==rooms.length||count('stairs')!==layout.cores.length)throw Error('Campus geometry and routes are from different builds');
 const sources=['campus-spec.json','site.json','ground.json','rooms.json','night.json','labels.json','scenes.json','routes.json'];
 const digest=hash(model);
 const revision=hash([digest,...sources.map(s=>sourceHash(s)),sourceHash('campus.js')].join('|'));
 const anchors=Object.fromEntries([...starts].map(([id,s])=>[id,{name:s.short||s.label,position:xyz(s.position),lookAt:xyz(s.look)}]));
 const data={schema:mapSpec.version,mapId:mapSpec.id,revision,geometry,sha256:digest,
    units:'m',up:'+Y',killY:mapSpec.killY,defaultSpawn:mapSpec.defaultSpawn,quick:mapSpec.quick,anchors};
 const out=path.resolve(__dirname,'../output');
 fs.writeFileSync(path.join(out,'campus.map.json'),JSON.stringify(data,null,2)+'\n');
 fs.copyFileSync(path.join(__dirname,'player.json'),path.join(out,'player.json'));
 console.log('Map',data.mapId,revision.slice(0,12),starts.size,'anchors');
 return data
}
module.exports={load,mapExport,bundle};
if(require.main===module)mapExport(fs.readFileSync(path.join(__dirname,'../output',require('./campus-spec.json').geometry)));
