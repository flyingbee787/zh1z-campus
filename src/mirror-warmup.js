// The reflection renders in linear colour space, generating shader variants
// distinct from the default framebuffer. Compile these before the first draw.
import * as T from 'three'
export function mirrorWarmup(renderer,scene,water){
 let ticket=null
 const gl=renderer.getContext()
 // Compile independent copies so the main pass cannot replace the program
 // being polled by compileAsync. Only shader-affecting differences matter here.
 function start(state,camera){
   const group=new T.Group(),seen=new Set(),materials=[]
   const add=o=>{
     if(!o.isMesh&&!o.isPoints||water.has(o))return
     const m=o.material,g=o.geometry
     if(!m||!m.visible||Array.isArray(m))return
     const key=[m.type,m.customProgramCacheKey(),m.side,m.transparent,m.vertexColors,
       m.forceSinglePass,m.flatShading,m.fog,!!m.map,!!m.alphaMap,!!m.emissiveMap,!!m.aoMap,!!m.alphaTest,
       !!g.attributes.tangent,!!o.isInstancedMesh,!!o.instanceColor,!!o.isPoints].join(':')
     if(seen.has(key))return
     seen.add(key)
     // Each side has its own linked program. Poll both, even though the
     // renderer normally tracks only the last program used by each material.
     const sides=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?[T.BackSide,T.FrontSide]:[m.side]
     for(const side of sides){
       const copy=m.clone()
       copy.side=side
       copy.onBeforeCompile=m.onBeforeCompile.bind(m)
       copy.customProgramCacheKey=m.customProgramCacheKey.bind(m)
       materials.push(copy)
       const sample=o.isInstancedMesh?new T.InstancedMesh(g,copy,0):o.isPoints?new T.Points(g,copy):new T.Mesh(g,copy)
       if(o.instanceColor)sample.instanceColor=o.instanceColor
       group.add(sample)
     }
   }
   state.campus.traverse(add);add(state.sky);add(state.floor)
   for(const o of scene.children)if(o.isPoints&&o.visible)o.traverseVisible(add)
   const t=ticket={night:state.night,winter:state.winter,materials,done:false}
   renderer.compileAsync(group,camera,scene).then(()=>{t.done=true},()=>{t.done=true})
 }
 function reset(){
   if(ticket)for(const m of ticket.materials)m.dispose()
   ticket=null
 }
 renderer.domElement.addEventListener('webglcontextrestored',reset)
 return (state,camera)=>{
    if(state.shoot||!gl.getExtension('KHR_parallel_shader_compile'))return true
    if(ticket&&(ticket.night!==state.night||ticket.winter!==state.winter)){
       if(!ticket.done)return false
       reset()
    }
    if(!ticket)start(state,camera)
    return ticket.done
 }
}
