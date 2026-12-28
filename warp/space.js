import * as T from 'three'
import {makeVillain} from '../src/villain.js'
import {LANE} from '../src/race.js'
import {makeSeal} from './seal.js'
import {space,ease} from './track.js'

const {PI,sin,cos,min,max}=Math
const {lerp}=T.MathUtils

// The lane test, footsteps and lights stay in the straight street's
// coordinates. Project its cross-sections onto a helix around the camera's
// line of sight. The first six metres stay rigid, even at peak twist.
const bend=`
uniform vec4 folds;
vec3 warp(vec3 p){
  float z=-p.z;
  if(z<6.)return p;
  float k=smoothstep(6.,48.,z);
  float a=folds.x*k;
  float s=sin(a), c=cos(a);
  p.y-=3.65;
  p.xy=mat2(c,s,-s,c)*p.xy;
  p.y+=3.65;
  p.xy+=folds.yz*smoothstep(6.,34.,z);
  return p;
}
vec4 warpView(vec4 mv){
  vec3 world=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
  return projectionMatrix*viewMatrix*vec4(warp(world),1.);
}
`
const stripes=`
  // A pair of luminous rails traces each side of the folded street.
  float endGlow=exp(-19.*abs(x-3.98));
  float dashes=step(.24,fract((st.y+x*.32)/2.4));
  vec3 trim=mix(vec3(.015,.84,1.8),vec3(1.,.07,.56),step(0.,st.x));
  col+=trim*(endGlow*(.72+.48*dashes)+.18*exp(-3.3*abs(x-3.98)))*folds.w;
  // A moving transverse band is the actual push line. Jump as it reaches
  // the character. Chevrons indicate the direction of the impulse.
  float dist=p.z-wave.x;
  if(abs(dist)<2.6 && abs(wave.y)>.1){
    float wing=abs(dist);
    float bar=abs(fract((p.x*wave.y+wing*.81-wave.z)/1.31)-.5);
    float arrow=(1.-smoothstep(.114,.132,bar))*(1.-smoothstep(.53,.56,wing));
    float edge=exp(-23.*abs(wing-.86));
    col=mix(col,vec3(.39,.012,.39),.72*(1.-smoothstep(.86,1.96,wing)));
    col+=vec3(1.38,.05,.38)*(edge+.39*exp(-1.3*wing));
    col+=vec3(1.96,.79,.24)*arrow;
  }
`

function foldScene(scene){
  const folds={value:new T.Vector4()},wave={value:new T.Vector3()}
  const seen=new WeakSet()
  function prepare(object){
    const material=object.material
    if(!material||!object.geometry)return
    if(material.isShadowMaterial){
      object.geometry=new T.PlaneGeometry(8.76,25,8,50).rotateX(-PI/2)
    }
    const road=material.uniforms?.grain
    if(road)object.geometry=new T.PlaneGeometry(8.82,112,12,224)
    if(seen.has(material))return
    seen.add(material)
    if(material.isShaderMaterial){
      if(road){
        material.vertexShader=bend+material.vertexShader.replace('viewMatrix*vec4(p,1.)','viewMatrix*vec4(warp(p),1.)')
        material.fragmentShader='uniform vec4 folds; uniform vec3 wave;\n'+material.fragmentShader
          .replace('col=mix(col,mist',stripes+'col=mix(col,mist')
      }else if(object.geometry.getAttribute('diam')){
        material.vertexShader=bend+material.vertexShader.replace('gl_Position=projectionMatrix*mv;', 'gl_Position=warpView(mv);')
      }else return
      Object.assign(material.uniforms,{folds,wave})
      return
    }
    const key=material.customProgramCacheKey()
    const compile=material.onBeforeCompile
    material.customProgramCacheKey=()=>key+'-folds'
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.folds=folds
      shader.vertexShader=bend+shader.vertexShader
        .replace('#include <project_vertex>','#include <project_vertex>\n gl_Position=warpView(mvPosition);')
        .replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = warpView(mvPosition);')
    }
  }
  let live
  scene.onBeforeRender=(renderer,scene,camera)=>{
    if(!live)return
    const {tilt,p}=live
    const side=sin(PI*p)
    if(tilt){
      // Protect the outside lane on tall phones while the horizon is vertical.
      if(camera.aspect<.94){
        camera.fov+=side*min(31,35*(.94-camera.aspect))
        camera.rotation.x-=.105*side
        camera.updateProjectionMatrix()
      }
      camera.rotateZ(tilt)
      camera.updateMatrixWorld()
    }
  }
  let count=0
  return (r,now)=>{
    if(count!==scene.children.length){
      scene.traverse(prepare)
      count=scene.children.length
    }
    live=space(r)
    folds.value.set(live.twist,live.bend,live.rise,1-ease(r.d,333,350))
    const next=r.waves.find(w=>w.at>r.d-4&&w.at<r.d+20)
    wave.value.set(next?r.d-next.at:0,next?.side||0,r.calm?0:now*2)
    return live
  }
}

export function anomaly({scene,radial,light,fx}){
  const apply=foldScene(scene)
  const {root,pose}=makeVillain()
  scene.add(root)
  light.prepare(root)
  const seal=makeSeal(scene,radial)
  const halo=new T.Sprite(new T.SpriteMaterial({
    map:radial([[0,'#ffffff'],[.47,'#ffffff77'],[1,'#ffffff00']]),
    color:0xb02afe,blending:T.AdditiveBlending,opacity:.66,transparent:true,depthWrite:false
  }))
  scene.add(halo)
  // Two concentric crowns of ice prisms, driven by the boss's charge.
  const teeth=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),48)
  const prism=new T.Object3D()
  teeth.frustumCulled=false
  for(let i=0;i<48;i++)teeth.setColorAt(i,new T.Color(i%4?0x9eefff:0xffcb29).multiplyScalar(1.8))
  scene.add(teeth)
  const ring=new T.Mesh(new T.TorusGeometry(1.8,.021,6,96),new T.MeshBasicMaterial({color:0x96edff,transparent:true}))
  scene.add(ring)
  let struck=0,broken=false
  return (r,now)=>{
    const state=apply(r,now)
    const {calm,d}=r
    if(!d){struck=0;broken=false}
    const still=calm?0:1
    const exit=ease(d,318,336), won=r.keys===3
    const inverted=state.p
    const last=r.clocks.find(c=>c.taken&&now-c.taken<.94)
    const age=last?now-last.taken:5
    const hit=ease(age,.35,.405)*(1-ease(age,.41,.81))
    const next=r.waves.find(w=>w.at>d&&w.at<d+19)
    const charge=next?ease(d,next.at-19,next.at-4):max(sin(inverted*PI),.45*state.twirl)
    const turn=won?exit:0
    const x=(r.preview?(innerWidth<innerHeight?1.04:1.55):1.55*sin(now*1.72)*still)-exit*3.6
    const y=3.63+.14*still*cos(now*2.7)+(won?-2.65:6)*exit
    const z=(r.preview?-6.65:-10.63)+1.2*charge-hit*1.73-(won?-11:13)*exit
    root.visible=halo.visible=teeth.visible=ring.visible=exit<1
    if(root.visible){
      root.position.set(x,y,z)
      root.rotation.set(.07+.35*hit,-x*.061,.083*still*sin(now*1.7)+.33*hit-PI*2*turn*still)
      root.scale.setScalar(r.preview?1.1:1.03)
      pose(now,{reduce:calm,round:d>228?2:1,hit,charge,defeat:turn,look:(r.x-x)/3})
      halo.position.set(x,y,z-1.11)
      halo.scale.setScalar(6.6+1.3*charge)
      halo.material.color.setRGB(.63,hit+.056,.95)
      ring.position.set(x,y,z-.43)
      ring.scale.setScalar(1+.12*charge+.18*hit)
      ring.material.opacity=.52+.37*charge
      for(let i=0;i<48;i++){
        const a=i/24*PI+.17*now*still
        const large=i%4===0
        const size=(large?.145:.062)*(1+.25*charge)
        const rad=ring.scale.x*1.8
        prism.position.set(x+sin(a)*rad,y+cos(a)*rad,z-.41)
        prism.rotation.z=-a
        prism.scale.set(size*.45,size,size*.46)
        prism.updateMatrix()
        teeth.setMatrixAt(i,prism.matrix)
      }
      teeth.instanceMatrix.needsUpdate=true
      if(age>.39&&last&&struck!==last){
        struck=last
        fx.burst(x,y,z+1,'coin',calm?6:38)
      }
      if(won&&exit>.45&&!broken){
        broken=true
        fx.burst(x,y,z,'win',calm?8:67)
      }
    }
    const clock=r.clocks.find(c=>c.at>d-2&&c.at<d+43&&!c.taken)
    const token=seal.root
    token.visible=!!clock||age<.41
    if(!token.visible)return
    const flying=age<.41
    const c=flying?last:clock
    const u=flying?ease(age,0,.41):0
    token.position.set(lerp(LANE*c.lane,x,u),lerp(1.22,y,u)+sin(PI*u)*.94,lerp(flying?-1:d-c.at,z+1,u))
    token.scale.setScalar(1-.55*u)
    seal.update(now,calm,1-ease(c.at-d,0,14))
  }
}
