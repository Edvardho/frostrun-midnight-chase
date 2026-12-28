import * as T from 'three'

// A single scene pass. The soft glow is filtered at 1/4 resolution.
// The final pass uses resolved depth for contact shading, depth falloff
// and edge softness. Interface and text are never sent through the lens.
const quadVS=`
varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
const filterFS=`
uniform sampler2D source;
uniform vec2 pixel;
varying vec2 coord;
vec3 extract(vec2 p){
  vec3 c=texture2D(source,p).rgb;
  float hot=max(max(c.r,c.g),c.b)*.42+dot(c,vec3(.21,.56,.05));
  return min(c,vec3(3.2))*smoothstep(.76,1.52,hot);
}
void main(){
  vec3 c=extract(coord+pixel)+extract(coord-pixel)+extract(coord+vec2(-pixel.x,pixel.y))+extract(coord+vec2(pixel.x,-pixel.y));
  gl_FragColor=vec4(.25*c,1.);
}`
const blurFS=`
uniform sampler2D source;
uniform vec2 direction;
varying vec2 coord;
void main(){
  vec3 c=texture2D(source,coord).rgb*.203;
  c+=(texture2D(source,coord+1.436*direction).rgb+texture2D(source,coord-1.436*direction).rgb)*.297;
  c+=(texture2D(source,coord+3.33*direction).rgb+texture2D(source,coord-3.33*direction).rgb)*.093;
  c+=(texture2D(source,coord+5.23*direction).rgb+texture2D(source,coord-5.23*direction).rgb)*.0085;
  gl_FragColor=vec4(c,1.);
}`
// During a portrait only, separate the street from the character before
// defocusing it. A weighted alpha keeps the red hat out of the sky at edges.
const farFS=`
uniform sampler2D source,depthMap;
uniform vec2 pixel;
uniform float zLimit;
varying vec2 coord;
vec4 tap(vec2 p){
  float w=step(zLimit,texture2D(depthMap,p).r);
  vec3 c=min(texture2D(source,p).rgb,vec3(3.));
  w*=.28+.72*smoothstep(.72,1.42,dot(c,vec3(.41,.70,.19)));
  return vec4(c*w,w);
}
void main(){
  vec2 stepXY=pixel*1.05, stepYX=stepXY*vec2(-1.,1.);
  gl_FragColor=.25*(tap(coord+stepXY)+tap(coord-stepXY)+tap(coord+stepYX)+tap(coord-stepYX));
}`
const lensFS=`
varying vec2 coord;
uniform sampler2D source, glow, depthMap;
uniform vec2 clip, pixel;
uniform float running,wide,ao,portrait,focus;
uniform sampler2D street;
vec3 bokeh(vec3 sharp){
  // Concentric rings on the reduced buffer. No random kernel or temporal noise.
  vec2 size=portrait*.013*vec2(wide,1.);
  vec4 sum=texture2D(street,coord);
  vec2 offset=vec2(1.,0.);
  for(int i=0;i<18;i++){
    offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
    sum+=texture2D(street,coord+offset*size*sqrt((float(i)+1.)*.05556));
  }
  return mix(sharp,sum.rgb/max(sum.a,.0001),smoothstep(.0,.32,sum.a));
}
float zAt(vec2 uv){
  float d=texture2D(depthMap,uv).r;
  return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
}
// Opposite taps cancel on flat or tilted snow, including the horizon.
// Reject disconnected surfaces so the hero gets no black silhouette.
float cavity(vec2 delta,float z,float extent){
  vec2 gaps=z-vec2(zAt(coord+delta),zAt(coord-delta));
  vec2 k=gaps*inversesqrt(gaps*gaps+extent*extent);
  vec2 valid=1.-smoothstep(vec2(extent*2.6),vec2(extent*6.),abs(gaps));
  // A single depth discontinuity on a silhouette is not a crevice.
  return clamp(dot(k,valid)-.055,0.,1.)*min(valid.x,valid.y);
}
vec3 shoulder(vec3 rgb){
  // Preserve the pure reds and golds, rolling off above diffuse white.
  vec3 hi=max(rgb-.68,0.);
  return min(rgb,vec3(.68))+hi/(1.+hi*2.25);
}
void main(){
  vec2 r=coord-vec2(.5,.59);
  float z=zAt(coord);
  vec3 color=texture2D(source,coord).rgb;
  // Reject isolated black samples on subpixel geometry in the fog.
  // Leave dark lines and genuine shadow boundaries alone.
  if(max(color.r,max(color.g,color.b))<.012){
    vec3 n=texture2D(source,coord+vec2(0.,pixel.y)).rgb;
    vec3 s=texture2D(source,coord-vec2(0.,pixel.y)).rgb;
    vec3 e=texture2D(source,coord+vec2(pixel.x,0.)).rgb;
    vec3 w=texture2D(source,coord-vec2(pixel.x,0.)).rgb;
    vec3 floorColor=min(min(n,s),min(e,w));
    if(dot(floorColor,vec3(.21,.72,.07))>.036)color=.25*(n+s+e+w);
  }
  // Resolve high-frequency contrast inside the near silhouettes too. MSAA
  // smooths triangle boundaries but not highlights or the fabric shader.
  if(z<14.){
    vec2 h=pixel*vec2(.48,.48);
    vec3 a=texture2D(source,coord+h).rgb;
    vec3 b=texture2D(source,coord-h).rgb;
    vec3 c=texture2D(source,coord+vec2(h.x,-h.y)).rgb;
    vec3 d=texture2D(source,coord+vec2(-h.x,h.y)).rgb;
    vec3 delta=abs(a-b)+abs(c-d);
    float edge=smoothstep(.058,.39,dot(delta,vec3(.23,.66,.11)));
    color=mix(color,(a+b+c+d)*.25,.45*edge);
  }
  float frameEdge=smoothstep(.22,.62,length(r*vec2(1.05,.74)));
  float blur=1.36*smoothstep(15.,56.,z)+1.12*frameEdge*running;
  if(blur>.1){
    vec2 shift=blur*vec2(pixel.x,pixel.y);
    vec2 d=vec2(shift.x,-shift.y);
    vec2 radial=r*running*frameEdge*.006;
    vec3 other=texture2D(source,coord+shift+radial).rgb+texture2D(source,coord-shift-radial).rgb+
               texture2D(source,coord+d).rgb+texture2D(source,coord-d).rgb;
    color=mix(color,other*.25,min(.78,.32*blur));
  }
  if(portrait>0. && z>focus){
    color=mix(color,bokeh(color),smoothstep(focus,focus+1.6,z)*smoothstep(.0,.53,portrait));
  }
  float occ=0.;
  if(ao>0. && z<24.){
    vec2 axis=vec2(wide,1.)/max(z,4.);
    occ=cavity(axis*vec2(.072,.019),z,.072)
       +cavity(axis*vec2(-.024,.065),z,.069)
       +cavity(axis*vec2(.036,-.018),z,.036)
       +cavity(axis*vec2(.015,.033),z,.034);
    if(portrait>0. && z<focus){
      vec2 fine=vec2(wide,1.)/max(z,1.);
      // Smaller contact radii and more directions under the fringe and
      // eyelids. Suppress the stair-stepping of distant silhouette taps.
      occ*=1.-.77*portrait;
      occ+=portrait*.57*(
         cavity(fine*vec2(.014,.007),z,.016)+cavity(fine*vec2(-.009,.013),z,.015)
        +cavity(fine*vec2(-.011,.033),z,.043)+cavity(fine*vec2(.029,.013),z,.039)
        +cavity(fine*vec2(.009,-.001),z,.012)+cavity(fine*vec2(.001,.009),z,.012)
        +cavity(fine*vec2(.021,-.014),z,.029)+cavity(fine*vec2(.006,.021),z,.028));
    }
    if(z>focus)occ*=1.-smoothstep(.0,.49,portrait);
    occ*=ao*(1.-smoothstep(12.,24.,z));
  }
  color*=max(vec3(.48),1.-vec3(.185,.16,.122)*occ);
  vec3 haze=texture2D(glow,coord).rgb;
  vec3 spill=texture2D(glow,coord+vec2(5.,-4.)*pixel).rgb;
  color+=.245*haze+.07*spill;
  color*=mix(vec3(.73,.8,.886),vec3(1.01),smoothstep(.015,.54,max(color.r,max(color.g,color.b))));
  float luma=dot(color,vec3(.22,.64,.14));
  color=mix(vec3(luma),color,1.115);
  color=max(color,vec3(.0015,.0029,.0085));
  color*=vec3(1.075,1.048,1.04)*(1.-.24*smoothstep(.095,.58,dot(r,r)));
  gl_FragColor=vec4(shoulder(color),1.);
  #include <colorspace_fragment>
}`

export function optics(renderer,scene,camera,low){
  const halfFloat=renderer.extensions.has('EXT_color_buffer_float')
  const type=halfFloat?T.HalfFloatType:T.UnsignedByteType
  const gl=renderer.getContext()
  const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,halfFloat?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
  const msaa=low?0:[4,2].find(n=>supported?.includes(n))||0
  const frame=new T.WebGLRenderTarget(1,1,{type,samples:msaa,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  const bloom=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
  const scratch=bloom.clone()
  const geo=new T.PlaneGeometry(2,2)
  const pixel={value:new T.Vector2()}, source={value:frame.texture}
  function pass(fragmentShader,uniforms){
    const material=new T.ShaderMaterial({vertexShader:quadVS,fragmentShader,uniforms,depthTest:false,depthWrite:false})
    const m=new T.Mesh(geo,material)
    m.frustumCulled=false
    return m
  }
  const threshold=pass(filterFS,{pixel,source})
  const horizontal=pass(blurFS,{source:{value:bloom.texture},direction:{value:new T.Vector2()}})
  const vertical=pass(blurFS,{source:{value:scratch.texture},direction:{value:new T.Vector2()}})
  const params={source,pixel,glow:{value:bloom.texture},depthMap:{value:frame.depthTexture},
    clip:{value:new T.Vector2(camera.near,camera.far)},running:{value:0},wide:{value:1},ao:{value:low?0:1}}
  const portraitParams={source,pixel,depthMap:params.depthMap,zLimit:{value:1}}
  const streetPass=pass(farFS,portraitParams)
  Object.assign(params,{portrait:{value:0},focus:{value:0},street:{value:scratch.texture}})
  const compose=pass(lensFS,params)
  renderer.info.autoReset=false
  const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  function size(w,h){
    const bw=Math.ceil(w/4),bh=Math.ceil(h/4)
    frame.setSize(w,h)
    bloom.setSize(bw,bh)
    scratch.setSize(bw,bh)
    pixel.value.set(1/w,1/h)
    params.wide.value=h/w
    horizontal.material.uniforms.direction.value.set(1.63/bw,0)
    vertical.material.uniforms.direction.value.set(0,1.63/bh)
  }
  function draw(strength,focus=0,portrait=0){
    params.portrait.value=low?0:portrait
    params.focus.value=focus
    params.running.value=strength
    renderer.info.reset()
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    renderer.setRenderTarget(bloom)
    renderer.render(threshold,screenCamera)
    renderer.setRenderTarget(scratch)
    renderer.render(horizontal,screenCamera)
    renderer.setRenderTarget(bloom)
    renderer.render(vertical,screenCamera)
    if(params.portrait.value>0){
      const {near,far}=camera
      portraitParams.zLimit.value=far*(focus-near)/(focus*(far-near))
      renderer.setRenderTarget(scratch)
      renderer.render(streetPass,screenCamera)
    }
    renderer.setRenderTarget(null)
    renderer.render(compose,screenCamera)
  }
  return {size,draw}
}
