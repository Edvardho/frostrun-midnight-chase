import * as T from 'three'
import {makeSeal} from '../warp/seal.js'
import {LANE} from './race.js'
import {space} from './chapters.js'
import {castCue,makeTethers} from './chase-cast.js'

const {PI,sin,cos,min,max}=Math
const {lerp,smoothstep}=T.MathUtils

// Keep lighting, shadow lookups and collision volumes in track coordinates.
// Deform the projection of each cross-section, leaving the last six metres
// straight so the runner always steps on the apparent contact point.
const bend=`
uniform vec4 folds;
vec3 curve(vec3 p){
  float z=-p.z;
  if(z<=6. || folds.w==0.)return p;
  float a=folds.x*smoothstep(6.,48.,z);
  float s=sin(a), c=cos(a);
  p.y-=3.65;
  p.xy=mat2(c,s,-s,c)*p.xy;
  p.y+=3.65;
  p.xy+=folds.yz*smoothstep(6.,34.,z);
  return p;
}
vec4 projectStreet(vec4 mv){
  if(folds.w==0.)return projectionMatrix*mv;
  vec3 world=cameraPosition+mv.xyz*mat3(viewMatrix);
  return projectionMatrix*viewMatrix*vec4(curve(world),1.);
}
`
const warning=`
  if(folds.w>0.){
    float edge=abs(x-3.98);
    float dashes=step(.24,fract((st.y+x*.32)/2.4));
    vec3 trim=st.x<0.?vec3(.015,.84,1.8):vec3(1.,.07,.56);
    col+=trim*(exp(-19.*edge)*(.72+.48*dashes)+.18*exp(-3.3*edge))*folds.w;
  }
  // The moving arrows meet the runner at the exact moment of the shove.
  float wing=abs(p.z-pulse.x);
  if(wing<2.6 && pulse.y!=0.){
    float bar=abs(fract((p.x*pulse.y+wing*.81-pulse.z)/1.31)-.5);
    float arrow=(1.-smoothstep(.114,.132,bar))*(1.-smoothstep(.53,.56,wing));
    float lineGlow=exp(-23.*abs(wing-.86));
    col=mix(col,vec3(.39,.012,.39),.72*(1.-smoothstep(.86,1.96,wing)));
    col+=vec3(1.38,.05,.38)*(lineGlow+.39*exp(-1.3*wing));
    col+=vec3(1.96,.79,.24)*arrow;
  }
`

function foldScene(scene,fixed,folds){
  const pulse={value:new T.Vector3()}
  const seen=new WeakSet()
  function prepare(object){
    const m=object.material
    if(!m||!object.geometry||seen.has(m))return
    seen.add(m)
    if(m.isShadowMaterial)object.geometry=new T.PlaneGeometry(8.76,25,8,50).rotateX(-PI/2)
    if(m.isShaderMaterial){
      if(m.uniforms.grain){
        if(!m.userData.split)object.geometry=new T.PlaneGeometry(8.82,112,12,224)
        m.vertexShader=bend+m.vertexShader.replace('viewMatrix*vec4(p,1.)','viewMatrix*vec4(curve(p),1.)')
        m.fragmentShader='uniform vec4 folds; uniform vec3 pulse;\n'+m.fragmentShader
          .replace('col=mix(col,mist',warning+'col=mix(col,mist')
        m.uniforms.pulse=pulse
      }else if(object.geometry.getAttribute('diam')){
        m.vertexShader=bend+m.vertexShader.replace('gl_Position=projectionMatrix*mv;', 'gl_Position=projectStreet(mv);')
      }else return
      m.uniforms.folds=folds
      return
    }
    const key=m.customProgramCacheKey()
    const compile=m.onBeforeCompile
    m.customProgramCacheKey=()=>key+'-folds'
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.folds=folds
      shader.vertexShader=bend+shader.vertexShader
        .replace('#include <project_vertex>','#include <project_vertex>\n gl_Position=projectStreet(mvPosition);')
        .replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectStreet(mvPosition);')
    }
  }
  let live,count=0
  scene.onBeforeRender=(renderer,scene,camera)=>{
    // The view appends a pool slot only when a new set of obstacles calls
    // for it. Install before first draw, avoiding a scene walk on every frame.
    for(;count<scene.children.length;count++){
      const child=scene.children[count]
      if(!fixed.has(child))child.traverse(prepare)
    }
    if(!live?.tilt)return
    if(camera.aspect<.94){
      // Extra clearance for the outer lanes on narrow screens as the
      // horizon passes through vertical. The view resets the lens each frame.
      const side=sin(PI*live.p)
      camera.fov+=side*min(31,35*(.94-camera.aspect))
      camera.rotation.x-=.105*side
      camera.updateProjectionMatrix()
    }
    camera.rotateZ(live.tilt)
    camera.updateMatrixWorld()
  }
  return (r,now,state)=>{
    live=state
    folds.value.set(live.twist,live.bend,live.rise,live.power)
    const w=r.pulses.find(w=>w.at>r.d-4&&w.at<=r.d+r.speed*w.warning)
    pulse.value.set(w?r.d-w.at:0,w?.side||0,r.calm?0:now*2)
    return w&&!w.done?smoothstep(1-(w.at-r.d)/(r.speed*w.warning),0,.76):max(sin(live.p*PI),.45*live.twirl)
  }
}

// The boss flies independently of the twisting street. His clock face is
// one instanced draw with a second mesh for the luminous rim.
function dial(scene){
  const root=new T.Group()
  scene.add(root)
  const ticks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),60)
  const prism=new T.Object3D()
  for(let i=0;i<60;i++){
    const a=PI*i/30
    const major=i%5===0
    const size=major?.149:.062
    prism.position.set(sin(a)*1.84,cos(a)*1.84,0)
    prism.rotation.z=-a
    prism.scale.set(size*.45,size,size*.46)
    prism.updateMatrix()
    ticks.setMatrixAt(i,prism.matrix)
    ticks.setColorAt(i,new T.Color(major?0xffbe10:0x9eefff).multiplyScalar(2))
  }
  const rim=new T.Mesh(new T.TorusGeometry(1.84,.021,6,96),
    new T.MeshBasicMaterial({color:0x96edff,transparent:true,depthWrite:false}))
  root.add(rim,ticks)
  return {root,update(boss,charge,hit,power,time,cast){
    root.position.copy(boss)
    root.position.z-=.44
    root.rotation.z=.17*time
    root.scale.setScalar((1+.12*charge+.18*hit)*power)
    rim.material.opacity=.52+.37*charge
    if(cast){
      root.rotation.z+=cast.bank*1.74
      root.scale.multiplyScalar(1-.13*cast.wind+.19*cast.slam)
    }
  }}
}


// The regular fight and the distortion share one villain. Keep him in the
// air over the last few metres of chapters that immediately lead to a duel.
export function makeChaseSpace({scene,runner,radial,fx,villain,glow,reduce}){
  const face=dial(scene)
  const seal=makeSeal(scene,radial)
  const halo=new T.Color(0x9d3fff)
  const anchor=new Set([runner.root,villain.root,glow,face.root,seal.root])
  const folds={value:new T.Vector4()}
  const project=foldScene(scene,anchor,folds)
  const tethers=makeTethers(scene,villain,bend,folds)
  let struck
  const loop={}

  return (r,now)=>{
    const {d,calm}=r
    const state=space(r)
    const charge=project(r,now,state)
    tethers(null)
    face.root.visible=seal.root.visible=false
    glow.material.color.setHex(0xff784d)
    if(r.battle)return null
    const chapter=r.chapters.find(c=>d>=c.start&&d<c.end)
      ||r.chapters.find(c=>d>=c.end&&r.battles.some(b=>d<b.start&&b.start-c.end>=0&&b.start-c.end<=15))
    if(!chapter)return null
    const duel=r.battles.find(b=>b.start>=chapter.end&&b.start-chapter.end<=15)
    const release=smoothstep(d,chapter.end-17,chapter.end)
    const quiet=calm||reduce
    const enter=1-smoothstep(d,chapter.start,chapter.start+(quiet?15:8))
    const motion=1-max(release,enter)
    const last=r.clocks.find(c=>c.chapter===chapter.id&&c.taken!=null&&now-c.taken<1.6)
    const age=last?now-last.taken:2
    const complete=last&&r.clocks.every(c=>c.chapter!==chapter.id||c.taken!=null)
    loop.enter=enter
    loop.depart=duel?0:release
    loop.round=duel?.round||1
    loop.approach=duel?release:0
    loop.hit=smoothstep(age,.36,.41)*(1-smoothstep(age,.41,.82))
    loop.spin=!calm&&complete?smoothstep(age,.41,1.29):0
    loop.cast=quiet||age<.82?null:castCue(chapter,d)
    loop.charge=max(motion*charge,loop.cast?.strength||0)
    glow.material.color.lerp(halo,motion)
    face.root.visible=motion>0
    const clock=r.clocks.find(c=>c.chapter===chapter.id&&c.at>d-2&&c.at<d+47&&c.taken==null)
    loop.show=boss=>{
      if(face.root.visible)face.update(boss,loop.charge,loop.hit,motion,quiet?0:now,loop.cast)
      if(loop.cast)tethers(loop.cast)
      if(last&&age>=.41&&struck!==last){
        struck=last
        fx.burst(boss.x,boss.y,boss.z+1,'coin',calm?6:31)
        if(complete)fx.burst(boss.x,boss.y,boss.z+1,'win',calm?7:57)
      }
      const flying=age<.41
      const token=seal.root
      token.visible=flying||!!clock
      if(!token.visible)return
      const c=flying?last:clock
      const u=flying?smoothstep(age,0,.41):0
      const z=flying?-1:d-c.at
      token.position.set(lerp(LANE*c.lane,boss.x,u),lerp(1.22,boss.y,u)+sin(PI*u)*.94,lerp(z,boss.z+1.1,u))
      // Project the whole dial on the same curved lane as the road. It
      // remains circular at a distance and flies free once thrown back.
      token.rotation.z=0
      if(!flying&&z< -6){
        const angle=state.twist*smoothstep(-z,6,48)
        const offset=smoothstep(-z,6,34)
        const {x,y}=token.position
        token.position.x=x*cos(angle)-(y-3.65)*sin(angle)+state.bend*offset
        token.position.y=3.65+x*sin(angle)+(y-3.65)*cos(angle)+state.rise*offset
        token.rotation.z=angle
      }
      token.scale.setScalar(flying?1-.55*u:smoothstep(-z,-1.7,-.3)*(1-smoothstep(-z,34,47)))
      seal.update(now,calm,1-smoothstep(-z,0,14))
    }
    return loop
  }
}
