import * as T from 'three'

const {smoothstep}=T.MathUtils

// Use metres for the whole gesture, including the sparks, so pausing or
// replaying a section always puts the hands on the same beat as the street.
export function castCue(chapter,d){
  let t=d-chapter.start,reverse=1
  if(chapter.id===2&&t>28){
    // Take hold again just as the road starts turning over and back.
    reverse=d<1039?1:-1
    t=d-(reverse===1?871:1039)
  }
  if(t<=3||t>=28)return null
  const ramp=(a,b)=>smoothstep(t,a,b)
  const fade=1-ramp(20,28)
  const wind=ramp(3,9)*(1-ramp(9,12))
  const slam=ramp(9,12)*(1-ramp(12,16))
  const haul=ramp(12,16)*fade
  const grip=ramp(10,12)*(1-ramp(17,22))
  const strength=ramp(3,8)*fade
  // Scoop the wave, swing a half-turn like a lever, or crank the spiral.
  const wave=chapter.id===1,spiral=chapter.id===3
  const turn=wave?.48*haul:spiral?Math.sin((t-11)*.51)*haul:reverse*haul
  const bank=turn-(wave?.32:.54)*reverse*wind
  const lift=wind-.81*slam+(wave?.95:.53)*haul
  return {t,strength,wind,slam,haul,grip,turn,bank,lift}
}

// One transparent draw. Each side has a cable, a travelling streak along
// the kerb and two four-point glints. Only the street end is deformed.
export function makeTethers(scene,villain,bend,folds){
  const positions=[],uv=[],indices=[]
  function strip(side,kind,count){
    const first=positions.length/3
    for(let i=0;i<=count;i++){
      for(const edge of [-1,1]){
        positions.push(side,kind,0)
        uv.push(i/count,edge)
      }
      const a=first+2*i
      if(i<count)indices.push(a,a+1,a+2,a+2,a+1,a+3)
    }
  }
  for(const s of [-1,1]){
    strip(s,0,28)
    strip(s,1,44)
    strip(s,2,1)
    strip(s,3,1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const left={value:new T.Vector3()},right={value:new T.Vector3()}
  const cue={value:new T.Vector4()}
  const m=new T.ShaderMaterial({
    uniforms:{folds,left,right,cue},
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:bend+`
      uniform vec3 left,right;
      uniform vec4 cue;
      varying vec2 coord;
      varying float kind,side;
      vec3 kerb(float x,float u){
        return curve(vec3(x*3.98,.095,-9.25-24.*u));
      }
      vec3 cable(vec3 hand,float x,float u){
        vec3 p=mix(hand,kerb(x,0.),u);
        float arc=4.*u*(1.-u);
        float bend=.62+.13*sin(9.*u-cue.x*1.35);
        p.xy+=vec2(x*bend,.61)*arc;
        return p;
      }
      void main(){
        coord=uv;
        side=position.x;
        kind=position.y;
        vec3 hand=side<0.?left:right;
        float u=uv.x;
        vec3 p,across;
        if(kind<.5){
          p=cable(hand,side,u);
          vec3 tangent=cable(hand,side,u+.01)-cable(hand,side,u-.01);
          across=normalize(vec3(tangent.y,-tangent.x,0.))*.255;
        }else if(kind<1.5){
          p=kerb(side,u);
          across=(kerb(1.,u)-kerb(-1.,u))*.051;
        }else{
          coord.x=u*2.-1.;
          p=kind<2.5?hand:kerb(side,0.);
          float radius=kind<2.5?.6+.26*cue.y:.71+.57*cue.z;
          p.xy+=coord*radius;
          p.z+=.13;
          across=vec3(0.);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p+across*uv.y,1.);
      }
    `,
    fragmentShader:`
      uniform vec4 cue;
      varying vec2 coord;
      varying float kind,side;
      void main(){
        float t=cue.x;
        vec3 tint=side<0.?vec3(.014,.56,1.9):vec3(1.7,.015,.42);
        float a=abs(coord.y);
        float strength=cue.w;
        float core,glow;
        if(kind<1.5){
          float u=coord.x;
          if(kind<.5){
            float reach=smoothstep(9.,12.,t);
            strength*=smoothstep(-.05,.035,reach-u)*(1.-smoothstep(17.,22.,t));
            a=abs(coord.y+.105*sin(u*24.-t*1.59)*sin(u*3.14159));
          }else{
            float front=(t-12.)*.098;
            strength*=smoothstep(-.024,.045,front-u)*(1.-smoothstep(.07,.52,front-u));
          }
          float aa=clamp(fwidth(a)*.56,.022,.21);
          core=1.-smoothstep(.13-aa,.13+aa,a);
          glow=1.-smoothstep(.08,1.,a);
        }else{
          vec2 q=abs(coord);
          float r=length(q);
          float star=r+8.*q.x*q.y;
          core=1.-smoothstep(.12,.62,star);
          glow=1.-smoothstep(0.,1.,r);
          strength*=kind<2.5?1.-smoothstep(17.,21.,t):
            smoothstep(11.,12.,t)*(1.-smoothstep(14.,19.,t));
        }
        vec3 col=mix(tint,vec3(2.4,2.1,1.72),core);
        gl_FragColor=vec4(col,strength*max(core,.85*glow*glow));
      }
    `
  })
  const ribbons=new T.Mesh(geo,m)
  ribbons.name='Хватун • захват улицы'
  ribbons.visible=ribbons.frustumCulled=false
  scene.add(ribbons)
  return cast=>{
    ribbons.visible=!!cast
    if(!cast)return
    cue.value.set(cast.t,cast.wind,cast.slam,cast.strength)
    villain.tips[0].getWorldPosition(left.value)
    villain.tips[1].getWorldPosition(right.value)
  }
}
