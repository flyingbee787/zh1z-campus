import * as T from 'three';

// The viewfinder and the print share a 46 × 62 mm gate, 60 mm lens and f/12.7.
// Three renders linear light to an sRGB attachment. Sampling it decodes to linear.
const fragmentShader=`
  varying vec2 coord;
  uniform sampler2D picture, depths;
  uniform vec2 size, planes, miniFlash;
  uniform float focusMM, brightness;
  uniform highp uint grainSeed;
  uniform int mode;
  const vec3 luma=vec3(.2126,.7152,.0722);

  // Thin-lens circle of confusion, in pixels. Sample a disk, rejecting
  // sharply focused foreground when gathering a blurred background.
  float radiusAt(vec2 p){
    float invZ=mix(1./planes.x,1./planes.y,textureLod(depths,p,0.).r)*.001;
    float k=.5*60.*60.*size.x/(46.*12.7*(focusMM-60.));
    return clamp(k*(1.-focusMM*invZ),-24.,24.);
  }
  vec3 focusAt(vec2 p){
    float radius=radiusAt(p);
    vec3 total=texture2D(picture,p).rgb;
    if(abs(radius)<.45)return total;
    float weights=1.;
    vec2 arm=vec2(1.,0.);
    int samples=mode==2?32:12;
    for(int i=0;i<samples;i++){
      arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
      float r=abs(radius)*sqrt((float(i)+.5)/float(samples));
      vec2 q=p+arm*r/size;
      float weight=radius<0.?1.:smoothstep(r-.8,r+.8,abs(radiusAt(q)));
      total+=textureLod(picture,q,0.).rgb*weight;
      weights+=weight;
    }
    return total/weights;
  }
  // 将颗粒定位在相纸上，低分辨率下减弱未能分辨的细纹。
  float miniGrain(vec2 mm){
    vec2 grid=mm/.04;
    vec2 f=fract(grid);
    highp uvec2 cell=uvec2(floor(grid));
    highp uint n=cell.x+cell.y*4096u+grainSeed;
    highp uvec4 h=n+uvec4(0u,1u,4096u,4097u);
    h=(h^(h>>16))*0x7feb352du;
    h=(h^(h>>15))*0x846ca68bu;
    vec4 g=vec4(h>>8)/16777216.-.5;
    return mix(mix(g.x,g.y,f.x),mix(g.z,g.w,f.x),f.y)*min(1.,sqrt(.04*size.x/46.));
  }
  vec3 miniPosition(vec2 p){
    float z=1./mix(1./planes.x,1./planes.y,textureLod(depths,p,0.).r);
    return vec3((p-.5)*vec2(46.,62.)/60.,1.)*z;
  }
  float flashReach(float meters){
    return 1.-smoothstep(1.8,2.2,meters);
  }
  // 选深度更接近中心的邻点估算法线，避免把前后景之间的落差当作斜面。
  vec3 miniTangent(vec2 p,vec2 stepUV,vec3 pos){
    vec3 a=pos-miniPosition(p-stepUV), b=miniPosition(p+stepUV)-pos;
    return abs(a.z)<abs(b.z) ? a : b;
  }
  vec3 miniExposure(vec2 p,vec3 light){
    vec3 ambient=light*exp2(brightness);
    vec3 pos=miniPosition(p);
    float range=length(pos);
    if(range>=2.2) return ambient;
    vec3 dx=miniTangent(p,vec2(1./size.x,0.),pos);
    vec3 dy=miniTangent(p,vec2(0.,1./size.y),pos);
    float facing=abs(dot(normalize(cross(dx,dy)+vec3(0.,0.,1e-12)),pos/range));
    // 近距离限制峰值，近摄档降低灯功率，避免近物整片泛白。
    bool macro=focusMM<500.;
    float falloff=(macro ? .15 : 1.)/(range*range+(macro ? .04 : .22));
    float direct=miniFlash.x*falloff*flashReach(range)*mix(.24,1.,facing);
    // 画面不含材质原色。用曝光前的颜色估算反射率，极暗处仅补少量中性反射。
    vec3 reflectance=1.32*pow(min(vec3(1.),light*miniFlash.y+.012*miniFlash.x),vec3(.7));
    return ambient+direct*reflectance/(1.+2.*dot(ambient,luma));
  }
  vec3 miniPrint(vec2 p,vec3 light){
    const vec2 gate=vec2(46.,62.);
    vec2 mm=(p-.5)*gate;
    vec3 exposure=miniExposure(p,light);
    vec2 edge=mm/vec2(23.,31.);
    exposure*=exp2(-.22*dot(edge,edge));

    // instax mini 技术表图 8：用 S 曲线近似 log H → 反射密度。
    // 场景已经过显示映射，以 18% 灰锚定相对曝光，亮部额外展开。
    // 相邻感色层的响应有重叠，混合比例为 sRGB 输入下的近似值。
    vec3 layers=vec3(dot(exposure,vec3(.85,.14,.01)),
                     dot(exposure,vec3(.05,.88,.07)),
                     dot(exposure,vec3(.02,.15,.83)));
    vec3 logH=-2.165+.60*log2(max(layers,vec3(.0001))/.18)*.30103
                    +.24*min(layers-.18,vec3(1.));
    vec3 density=.21+2.11/(1.+exp(4.75*(logH+2.33)));
    // 低曝光时蓝通道最大密度约 2.1，红绿约 2.3；染料吸收带相互重叠。
    density+=vec3(0.,.03,-.22)*smoothstep(1.6,2.32,density);
    density=mix(density,vec3(dot(density,luma)),.08);
    float mid=smoothstep(.21,.6,density.g)*(1.-smoothstep(1.45,2.3,density.g));
    density+=(.009+.044*mid)*miniGrain(p*gate);

    // R = 10^(-D)，以相纸白为参考还原到 sRGB，保留白边与影像白的差别。
    vec3 reflected=vec3(.90,.91,.89)*exp2((.21-density)*3.32193);
    return 1.055*pow(reflected,vec3(1./2.4))-.055;
  }
  void main(){
    if(mode==1){
      float reading=sqrt(dot(texture2D(picture,coord).rgb,luma));
      gl_FragColor=vec4(reading,flashReach(length(miniPosition(coord))),0.,1.);
      return;
    }
    // readRenderTargetPixels starts at the bottom. Flip only the print.
    vec2 p=mode==2?vec2(coord.x,1.-coord.y):coord;
    vec3 light=focusAt(p);
    gl_FragColor=mode==2?vec4(miniPrint(p,light),1.):sRGBTransferOETF(vec4(light,1.));
  }
`;

// Meter the square root of luminance to limit the influence of bright sky.
// Nearby subjects reduce flash power and the ambient exposure at night.
function meter(pixels,uniforms){
 let total=0,near=0,weight=0;
 for(let i=0;i<pixels.length;i+=4){
   const reading=pixels[i]/255,reach=pixels[i+1]/255;
   total+=reading;near+=reading*reach;weight+=reach
 }
 const count=pixels.length/4,mean=Math.max(.0001,(total/count)**2);
 const nearMean=weight?(near/weight)**2:mean;
 const stops=Math.log2(.18/mean),night=T.MathUtils.smoothstep(stops,0,3.5);
 const power=(.085+.82*night)/(1+2*Math.max(0,nearMean-mean));
 uniforms.miniFlash.value.set(power,T.MathUtils.clamp(.18/mean,1,32));
 const coverage=Math.min(1,weight/(count*.08));
 uniforms.brightness.value=T.MathUtils.clamp(.58*stops*(1-.55*night*coverage),-1,Math.log2(62.5))
}

export function instantFilm(renderer,scene,camera,mobile){
 const sensor=new T.WebGLRenderTarget(1,1,{
   colorSpace:T.SRGBColorSpace,depthTexture:new T.DepthTexture(1,1),samples:mobile?0:4
 });
 const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const uniforms={
   picture:{value:sensor.texture},depths:{value:sensor.depthTexture},
   planes:{value:new T.Vector2(camera.near,camera.far)},size:{value:new T.Vector2()},
   focusMM:{value:2500},mode:{value:0},brightness:{value:0},
   miniFlash:{value:new T.Vector2()},grainSeed:{value:0}
 };
 const material=new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,fragmentShader,
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
 });
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
 quad.frustumCulled=false;
 function read(mode,w,h){
   output.setSize(w,h);
   renderer.setRenderTarget(output);
   uniforms.mode.value=mode;
   renderer.render(quad,camera);
   const pixels=new Uint8Array(w*h*4);
   renderer.readRenderTargetPixels(output,0,0,w,h,pixels);
   return pixels
 }
 const viewport=new T.Vector4();
 function render(frame,near,shoot){
   const ratio=renderer.getPixelRatio();
   // Keep an integer number of pixels per mm for the paper margins.
   const scale=T.MathUtils.clamp(Math.round(frame.width*ratio/46),shoot?20:1,mobile?(shoot?20:14):32);
   const w=46*scale,h=62*scale;
   renderer.getViewport(viewport);
   try{
     sensor.setSize(w,h);
     uniforms.size.value.set(w,h);
     uniforms.focusMM.value=near?375:2500;
     renderer.setRenderTarget(sensor);
     renderer.render(scene,camera);
     renderer.setRenderTarget(null);
     renderer.setViewport(frame.left,innerHeight-frame.bottom,frame.width,frame.height);
     uniforms.mode.value=0;
     renderer.render(quad,camera);
     if(!shoot)return;
     meter(read(1,46,62),uniforms);
     uniforms.grainSeed.value=Math.floor(Math.random()*0x100000000);
     return new ImageData(new Uint8ClampedArray(read(2,w,h).buffer),w,h)
   }finally{
     renderer.setRenderTarget(null);
     if(shoot)output.setSize(1,1);
     renderer.setViewport(viewport)
   }
 }
 return {render,dispose(){
   sensor.dispose();output.dispose();quad.geometry.dispose();material.dispose()
 }}
}
