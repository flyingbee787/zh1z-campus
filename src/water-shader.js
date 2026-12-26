// Adapted from flyingbee787, zh1z-campus PR #5.
import * as T from 'three';

// Periodic slopes in linear space. Mip levels average the slopes as the
// waves get smaller on screen, including when seen at a grazing angle.
export function waveTexture(){
 const size=128,data=new Uint8Array(size*size*2);
 const modes=[[1,0,.44,.03],[1,1,.24,.57],[2,-1,.12,.29],[3,2,.09,.82],[4,-3,.052,.44],[5,3,.035,.13]];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let dx=0,dy=0;
    for(const [u,v,a,phase] of modes){
       const wave=a*Math.cos(2*Math.PI*((x*u+y*v)/size+phase))/Math.hypot(u,v);
       dx+=wave*u;dy+=wave*v
    }
    const i=2*(x+y*size);
    data[i]=Math.round(127.5*(1+dx));data[i+1]=Math.round(127.5*(1+dy))
 }
 const texture=new T.DataTexture(data,size,size,T.RGFormat);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture
}

const waves=`
varying vec3 waterWorld;
uniform sampler2D waterWaves;
uniform float waterTime, waterY, waterRange, waterOrthoDistance;
uniform bool waterActive, waterNight;
uniform vec2 waterCenter;
#if CAMPUS_WATER != 3
  uniform sampler2D waterReflection, waterPreviousReflection;
  uniform mat4 waterReflectionMatrix, waterPreviousMatrix;
  uniform bool waterHasReflection, waterHasPreviousReflection;
  uniform float waterReflectionMix, waterReflectionWeight;

  vec3 planarReflection(sampler2D image, mat4 projection, vec3 point, vec3 fallback){
     vec4 projected=projection*vec4(point,1.);
     vec2 uv=projected.xy/max(.001,projected.w);
     vec2 margin=min(uv,1.-uv);
     float inside=smoothstep(0.,.06,min(margin.x,margin.y))*step(.001,projected.w);
     return mix(fallback,texture2D(image,clamp(uv,0.,1.)).rgb,inside);
  }
#endif

vec2 waterSlope(vec2 p, vec2 direction, float wavelength, float speed, float phase){
   vec2 crosswind=vec2(-direction.y,direction.x);
   vec2 uv=(vec2(dot(p,direction),dot(p,crosswind))-vec2(waterTime*speed,0.))/wavelength;
   vec2 slope=texture2D(waterWaves,uv+phase).rg*2.-1.;
   return slope.x*direction+slope.y*crosswind;
}

#if CAMPUS_WATER == 1
vec2 carpRipple(vec2 p, vec2 a, vec2 b, float period, float phase, float speed, float life, float strength){
   float cycle=(waterTime+phase)/period;
   float age=fract(cycle)*period;
   if(age>life) return vec2(0.);
   vec2 offset=p-mix(a,b,mod(floor(cycle),2.));
   float radius=length(offset),front=age*speed-radius;
   float packet=smoothstep(-.10,.04,front)*(1.-smoothstep(.28,.58,front));
   float envelope=smoothstep(0.,.25,age)*(1.-smoothstep(life*.48,life,age));
   return offset/max(.04,radius)*(strength*packet*envelope*sin(31.*front));
}

// A continuous coordinate across the channel. Reduce the cross-section
// coordinate next to exposed rocks so streamlines bend round their sides.
float rockDeflection(vec2 p, vec2 across, vec2 rock, float radius){
   vec2 delta=p-rock;
   return dot(delta,across)*radius*radius/(dot(delta,delta)+radius*radius);
}

vec2 gardenSlope(vec2 p, float detail){
   vec2 wind=vec2(.915,.403);
   float east=smoothstep(-102.,-89.,p.x);
   vec2 westWaves=waterSlope(p,wind,1.84,.13,.23)*.23+
      waterSlope(p,vec2(.54,.842),.87,.095,.62)*.096;
   vec2 eastWaves=waterSlope(p,wind,.91,.071,.67)*.143+
      waterSlope(p,vec2(.96,-.28),.51,.054,.14)*.041;
   vec2 pond=mix(westWaves,eastWaves,east);
   pond+=detail*waterSlope(p,vec2(.271,.963),mix(.36,.22,east),.056,.19)*mix(.066,.041,east);
   pond+=detail*carpRipple(p,vec2(-113.85,12.75),vec2(-111.5,10.7),6.7,.8,.53,3.6,.19);
   pond+=detail*carpRipple(p,vec2(-84.75,19.8),vec2(-83.55,18.65),8.9,3.25,.40,3.3,.135);

   float x=clamp(p.x+105.,-3.,19.);
   float centre=9.4+x*(.31+.016*x);
   vec2 stream=normalize(vec2(1.,.31+.032*x)),across=vec2(-stream.y,stream.x);
   float bank=(p.y-centre)*stream.x;
   float blend=smoothstep(-107.,-102.,p.x)*(1.-smoothstep(-91.,-87.5,p.x))*
      (1.-smoothstep(1.6,3.5,abs(bank)));
   if(blend>0.){
      float bend=rockDeflection(p,across,vec2(-97.8,11.7),.84)+
         rockDeflection(p,across,vec2(-96.8,14.45),.79)+
         rockDeflection(p,across,vec2(-92.2,16.2),.92);
      float along=x*(1.045+.006*x);
      vec2 channel=vec2(along,(bank-.91*bend)*1.85);
      vec2 flow=waterSlope(channel,vec2(.88,.475),.66,.177,.41);
      flow+=detail*.43*waterSlope(channel,vec2(.98,-.199),.30,.22,.77);
      pond=mix(pond,.19*(flow.x*stream+flow.y*across),blend);
   }
   return pond;
}

float gardenLamp(vec3 p, vec3 ray, vec3 lamp){
   vec3 toLight=lamp-p;
   float alignment=max(0.,dot(ray,normalize(toLight)));
   return (pow(alignment,112.)+.10*pow(alignment,42.))/(1.+.069*dot(toLight,toLight));
}
#endif

vec3 waterSky(vec3 ray){
   float sky=sqrt(max(0.,ray.y));
   if(waterNight)return mix(vec3(.037,.066,.108),vec3(.012,.030,.083),sky);
   return mix(vec3(.58,.70,.74),vec3(.117,.36,.60),sky);
}

vec3 waterSurface(vec3 shaded, vec3 normal, vec2 slope, float detail){
   vec3 view=inverseTransformDirection(isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition),viewMatrix);
   vec3 ray=reflect(-view,normal);
   float facing=clamp(view.y,0.,1.);
   float fresnel=pow(1.-facing,3.1);
   vec3 reflected=waterSky(ray),gleam=vec3(0.);
   float strength=.14+.55*fresnel,distortion=.65+1.4*fresnel;
   #if CAMPUS_WATER == 1
      reflected*=vec3(.74,.94,.92);
      if(waterNight){
         float warm=gardenLamp(waterWorld,ray,vec3(-121.,3.71,-18.17))+
            gardenLamp(waterWorld,ray,vec3(-104.4,3.71,-22.))+
            gardenLamp(waterWorld,ray,vec3(-104.67,3.71,-5.16))+
            gardenLamp(waterWorld,ray,vec3(-91.92,3.71,-9.72));
         float moon=pow(max(0.,dot(ray,normalize(vec3(-.058,.245,1.)))),84.);
         gleam=vec3(1.,.56,.26)*warm*.98+vec3(.23,.40,.70)*moon*.27;
         strength=.22+.55*fresnel;
      }
   #elif CAMPUS_WATER == 2
      reflected=waterNight?vec3(.037,.095,.144):vec3(.24,.46,.59);
      strength=.12+.40*fresnel;
      distortion=.36+.67*fresnel;
      // The reflected ray meets a strip in the hall's ceiling. Keep a
      // quiet highlight between updates of the planar reflection.
      vec2 ceiling=waterWorld.xz+ray.xz*(6.815-waterWorld.y)/max(.08,ray.y);
      float strip=abs(fract((ceiling.x+40.364)/5.0364+.5)-.5)*5.0364;
      float row=min(min(abs(ceiling.y+5.),abs(ceiling.y+12.)),min(abs(ceiling.y+20.),abs(ceiling.y+27.)));
      float fixture=exp(-8.*strip*strip-1.7*row*row)*step(-43.,ceiling.x)*step(ceiling.x,7.5);
      gleam=(waterNight?vec3(.36,.25,.15):vec3(.24,.33,.40))*fixture*.30*detail;
   #else
      strength=.17+.20*fresnel;
      float skyBand=ray.y-.64;
      float softLight=.42*exp(-23.*skyBand*skyBand)+
         .58*pow(max(0.,dot(ray,normalize(vec3(-.44,.73,-.52)))),16.);
      float rim=1.-smoothstep(.20,.357,length(waterWorld.xz-waterCenter));
      gleam=(waterNight?vec3(.23,.26,.30):vec3(.34,.46,.51))*softLight*(.16+.26*rim)*detail;
   #endif
   #if CAMPUS_WATER != 3
     if(waterHasReflection){
        vec3 point=waterWorld+distortion*vec3(slope.x,0.,-slope.y);
        vec3 planar=planarReflection(waterReflection,waterReflectionMatrix,point,reflected);
        if(waterReflectionMix<1.){
           vec3 earlier=reflected;
           if(waterHasPreviousReflection)
              earlier=planarReflection(waterPreviousReflection,waterPreviousMatrix,point,reflected);
           planar=mix(earlier,planar,waterReflectionMix);
        }
        reflected=mix(reflected,planar,waterReflectionWeight);
     }
   #endif
   return mix(shaded,reflected,strength)+gleam;
}
`;

export function waterMaterial(material,entry,uniforms){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+(entry.failed?'':'-water-'+entry.kind);
 material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer);
    if(entry.failed)return;
    Object.assign(shader.uniforms,uniforms,entry.uniforms);
    shader.vertexShader='varying vec3 waterWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      waterWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader=('#define CAMPUS_WATER '+entry.kind+'\n'+shader.fragmentShader)
      .replace('#include <common>','#include <common>\n'+waves).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      bool waterTop=waterActive&&gl_FrontFacing&&abs(waterWorld.y-waterY)<.0015&&
         inverseTransformDirection(normal,viewMatrix).y>.995;
      float waterDetail=0.;
      vec2 surfaceSlope=vec2(0.);
      if(waterTop){
         vec2 p=vec2(waterWorld.x,-waterWorld.z);
         float distanceToWater=isOrthographic?waterOrthoDistance:length(vViewPosition);
         float fade=1.-smoothstep(waterRange*.48,waterRange,distanceToWater);
         waterDetail=1.-smoothstep(waterRange*.15,waterRange*.58,distanceToWater);
         if(fade>0.){
            #if CAMPUS_WATER == 1
               surfaceSlope=gardenSlope(p,waterDetail)*fade;
            #elif CAMPUS_WATER == 2
               surfaceSlope=(waterSlope(p,vec2(.94,.342),.42,.077,.14)*.136+
                  waterDetail*waterSlope(p,vec2(.37,-.929),.21,.055,.72)*.086)*fade;
            #else
               float rim=1.-smoothstep(.22,.357,length(waterWorld.xz-waterCenter));
               surfaceSlope=waterSlope(p,vec2(.94,.342),.076,.017,.39)*(.185*rim*fade);
            #endif
         }
         normal=normalize(normal+mat3(viewMatrix)*vec3(surfaceSlope.x,0.,-surfaceSlope.y));
         metalnessFactor=0.;
         #if CAMPUS_WATER == 1
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.057,.196,.124),.26);
           roughnessFactor=.25;
         #elif CAMPUS_WATER == 2
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.296,.412),.18);
           roughnessFactor=.24;
         #else
           roughnessFactor=.32;
         #endif
      }
    `).replace('#include <opaque_fragment>',`
      if(waterTop){
         vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
         outgoingLight=waterSurface(outgoingLight,worldNormal,surfaceSlope,waterDetail);
      }
      #include <opaque_fragment>
    `);
 }
}
