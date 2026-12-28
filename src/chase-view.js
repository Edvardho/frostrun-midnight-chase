import * as T from 'three'
import {spectacle} from './spectacle.js'
import {treasures} from './treasures.js'
import {wardrobe,antics,boast} from './wardrobe.js'
import {makeVillain} from './villain.js'
import {LANE} from './race.js'
import {RELEASE, IMPACT} from './chase.js'
import {makeImpact} from './impact.js'
import {midnight} from './midnight.js'
import {makeChaseSpace} from './chase-space.js'

const {sin,cos,PI,max,min}=Math
const {lerp,clamp,smoothstep}=T.MathUtils
const blue=0x18ebff
const bright=(color,strength=1,extra={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(strength),...extra})
const translucent={transparent:true,depthWrite:false}
function mesh(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
function haze(parent,texture,color,size,opacity){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  sprite.scale.setScalar(size)
  parent.add(sprite)
  return sprite
}
const disk=new T.PlaneGeometry(1,1).rotateX(-PI/2)
const torus=(r,t)=>new T.TorusGeometry(r,t,8,56)
const ice=new T.MeshPhongMaterial({color:0xe9fcff,specular:0x84a8c9,shininess:27})
function snowToken(parent,fog){
  const obj=new T.Group()
  parent.add(obj)
  const base=mesh(obj,disk,bright(blue,1.3,{map:fog,...translucent}),0,.043,0)
  base.scale.set(2.35,1,2.1)
  const inner=new T.Group()
  obj.add(inner)
  mesh(inner,new T.SphereGeometry(.49,28,18),ice)
  mesh(inner,torus(.64,.094),bright(0x0569ca))
  mesh(inner,torus(.645,.058),bright(0x40faff,2),0,0,.066)
  mesh(inner,torus(.53,.026),bright(0xf6ffff,1.6),0,0,.071)
  const gem=new T.OctahedronGeometry(.12)
  const glow=bright(0xeaffff,2)
  for(let i=0;i<4;i++){
    const a=PI*i*.5
    const tip=mesh(inner,gem,glow,.76*cos(a),.76*sin(a),.05)
    tip.scale.set(1.48,.61,.8)
    tip.rotation.z=a
  }
  haze(inner,fog,blue,3.8,.72).position.z=-.42
  return {obj,show(x,z,time){
    obj.visible=true
    obj.position.set(x,0,z)
    inner.rotation.z=.53*sin(3*time)
    inner.position.y=1.07+.085*sin(time*4)
    inner.scale.setScalar((1+.055*sin(6.7*time))*smoothstep(-z,-1,.18))
  }}
}
function boulderGeometry(){
  const g=new T.SphereGeometry(1,44,32)
  const p=g.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const n=sin(9*x+2*z)*cos(8*y-5*x)*sin(9*z-2*y)
    const k=1+.048*n+.017*cos(15*(x+y-z))
    p.setXYZ(i,x*k,y*k,z*k)
    const f=smoothstep(n+.085*sin(20*(x+y)), -.9,.28)
    colors.push(.48+.52*f,.71+.29*f,1)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}
// An amber lane marker warns before the ball leaves the claws. It reaches
// the hero's feet exactly on the collision plane, independent of screen size.
function avalanche(parent,geometry,fog){
  const obj=new T.Group()
  parent.add(obj)
  const warn=bright(0xff1436,1.4,{...translucent,side:T.DoubleSide})
  const range=mesh(obj,disk,bright(0xff1d21,1,{map:fog,...translucent}),0,.055,-5)
  range.scale.set(3.35,1,15)
  const mark=new T.Group()
  obj.add(mark)
  for(const s of [-1,1]){
    mesh(mark,new T.PlaneGeometry(.105,10).rotateX(-PI/2),warn,s*1.03,.049,-5.18)
    for(let i=0;i<3;i++){
      const arrow=mesh(mark,new T.PlaneGeometry(.76,.22).rotateX(-PI/2),warn,s*.28,.062,-1.7-i*1.72)
      arrow.rotation.y=s*.52
    }
  }
  const shade=mesh(obj,disk,bright(0x263e89,1,{map:fog,...translucent}))
  const snow=mesh(obj,geometry,new T.MeshPhongMaterial({vertexColors:true,specular:0x87b2df,shininess:18}))
  snow.castShadow=true
  const halo=haze(obj,fog,0xff2746,4.4,.85)
  return {obj,show(s,until,heroTime,boss,reduce,warning){
    const x=s*LANE
    obj.position.x=x
    obj.visible=true
    const t=1-until/warning
    const release=smoothstep(t,.13,.48)
    const depth=until>0?lerp(boss.z+1.15,0,clamp((t-.18)/.82,0,1)):until*23
    const scale=.99*smoothstep(t,.08,.36)
    const start=boss.x+clamp(x-boss.x,-1.52,1.52)
    snow.position.set((start-x)*(1-release),lerp(boss.y-.4,1.02,release)+.13*Math.abs(sin(depth*1.04)),depth)
    snow.rotation.set(3.5+depth,.42*sin(depth*.44),-.31)
    snow.scale.setScalar(scale)
    halo.position.copy(snow.position)
    halo.position.z-=.7
    halo.scale.setScalar(scale*4.8)
    shade.scale.set(scale*3.48,1,scale*2.43)
    shade.position.set(snow.position.x,.03,depth)
    const opacity=smoothstep(t,0,.13)*(1-smoothstep(t,.91,1.07))
    warn.opacity=opacity*(reduce?.84:.77+.18*sin(12*heroTime))
    range.material.opacity=.7*opacity
    mark.position.z=reduce?0:(heroTime*2.15%1.72)
  }}
}

function blizzard(scene,reduce){
  const count=reduce?190:1360
  const p=[]
  for(let i=0;i<count;i++)p.push(21*sin(i*27),i%13,22*cos(i*48),.5+.47*sin(i*77))
  const geo=new T.BufferGeometry(),seed=new T.InterleavedBuffer(new Float32Array(p),4)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(seed,3,0))
  geo.setAttribute('factor',new T.InterleavedBufferAttribute(seed,1,3))
  const uniforms={power:{value:0},clock:{value:0},pixels:{value:1}}
  const mat=new T.ShaderMaterial({
    ...translucent,uniforms,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float factor;
      uniform float power,clock,pixels;
      varying float intensity;
      void main(){
        vec3 p=position;
        p.x=mod(p.x+clock*(10.+factor*4.),26.)-13.;
        p.y=mod(p.y+sin(position.x+clock*3.)*.52-clock*1.7,11.)-2.;
        p.z=mod(p.z+clock*6.,26.)-21.;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*(.23+.46*factor)/max(1.5,-mv.z),3.,108.);
        intensity=power*(.35+.53*factor)*smoothstep(1.,4.,-mv.z);
      }`,
    fragmentShader:`
      varying float intensity;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(vec2(p.x*2.,(p.y-.18*p.x)*13.));
        gl_FragColor=vec4(.55,.88,1.,intensity*(1.-smoothstep(.0,1.,r)));
      }`
  })
  const obj=new T.Points(geo,mat)
  obj.frustumCulled=false
  scene.add(obj)
  // Low-contrast, wind-swept frost only on the margins of the image. Keep
  // the centre clear so the player can always read the next lane.
  const wind=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,...translucent,depthTest:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform float power,clock;
      void main(){
        vec2 st=uv0-.5;
        float rim=smoothstep(.22,.6,length(st*vec2(1.16,.85)));
        float q=st.y+.078*sin(st.x*3.+clock*1.35)+st.x*.09;
        float stream=.5+.5*cos(q*97.+sin(q*18.-clock*4.)*2.+st.x*4.-clock*6.);
        float gust=.65+.35*cos(st.x*6.-clock*4.+q*21.);
        gl_FragColor=vec4(.71,.91,1.,rim*power*(.35+.4*gust*pow(stream,3.)));
      }`
  }))
  wind.frustumCulled=false
  wind.renderOrder=900
  return (time,power,pixels)=>{
    wind.visible=power>0
    obj.visible=power>0
    uniforms.power.value=power
    uniforms.clock.value=time*(reduce?.24:1)
    uniforms.pixels.value=pixels
  }
}

function parcel(parent,color,ribbon){
  const box=new T.Group()
  parent.add(box)
  const paper=new T.MeshPhongMaterial({color}),tie=bright(ribbon,1.35)
  mesh(box,new T.BoxGeometry(.61,.55,.61),paper)
  mesh(box,new T.BoxGeometry(.66,.13,.66),paper,0,.23)
  mesh(box,new T.BoxGeometry(.68,.58,.087),tie)
  mesh(box,new T.BoxGeometry(.087,.58,.68),tie)
  for(const s of [-1,1]){
    const bow=mesh(box,torus(.1,.031),tie,.097*s,.36,0)
    bow.scale.y=.64
    bow.rotation.z=s*.32
  }
  return box
}
export function chaseScene({scene,camera,runner,light,radial,fx,reduce}){
  const celebrate=midnight({scene,radial,reduce})
  const impactEffect=makeImpact({scene,runner,light,radial,reduce})
  const villain=makeVillain(),root=villain.root
  const mood=antics(villain.body)
  const brag=boast(scene,fx)
  const costumes=wardrobe(runner,scene,light)
  const act=spectacle({scene,camera,runner,light,radial,fx,reduce})
  const cache=treasures({scene,runner,light,radial,fx,reduce})
  root.visible=false
  scene.add(root)
  light.prepare(root)
  const texture=radial([[0,'#fff'],[.42,'#ffffff8f'],[.79,'#ffffff24'],[1,'#ffffff00']])
  const glow=haze(scene,texture,0xff784d,7.3,.51)
  const updateSpace=makeChaseSpace({scene,runner,radial,fx,villain,glow,reduce})
  const storm=blizzard(scene,reduce)
  const globe=snowToken(scene,texture)
  const snow=boulderGeometry()
  const balls=[avalanche(scene,snow,texture),avalanche(scene,snow,texture)]
  const shot=mesh(scene,new T.SphereGeometry(.15,24,16),bright(0xf4ffff,2.1))
  const trailGlow=haze(shot,texture,blue,1.52,.88)
  const tail=Array.from({length:7},()=>mesh(scene,shot.geometry,bright(blue,2.2,{...translucent})))
  const gifts=[parcel(scene,0x0bdbbc,0xffdc24),parcel(scene,0xf51545,0xffde41),parcel(scene,0x7d26e7,0x99fcff)]
  const origin=new T.Vector3(),where=new T.Vector3()
  let previousRace=null,impact=-10,previousShot
  return (r,now,px)=>{
    if(r!==previousRace){impact=-10;previousShot=null;previousRace=r}
    costumes(r,now)
    act(r,now)
    cache(r,now)
    mood(r,now)
    impactEffect(r,now)
    celebrate(r,now)
    const {d,battle,time}=r
    const loop=updateSpace(r,now)
    const raid=r.raids?.find(a=>d>=a.start&&d<=a.end)
    const theft=d<36
    const won=battle&&r.defeated>=battle.round
    const since=time-r.victoryAt
    const hit=loop?loop.hit:1-smoothstep(time-r.hitAt,.02,.47)
    const active=!!battle||!!raid||theft||!!loop
    const depart=won?smoothstep(since,.49,1.85):raid?smoothstep(d,raid.end-9,raid.end):theft?smoothstep(d,13,35):loop?.depart||0
    const enter=raid?1-smoothstep(d,raid.start,raid.start+14):battle&&r.training?1-smoothstep(d,battle.start,battle.start+15):loop?.enter||0
    root.visible=glow.visible=active&&depart<1
    globe.obj.visible=shot.visible=false
    for(const o of tail)o.visible=false
    for(const b of balls)b.obj.visible=false
    const gust=raid?(1-enter)*(1-depart):battle?(battle.round===2?.55:.18)*(1-enter)*(1-depart):0
    storm(now,gust,px)
    const boss=root.position
    if(!active)brag(r,boss)
    if(active){
      const round=battle?.round||loop?.round||0
      const cast=loop?.cast
      const size=battle?1.13:loop?lerp(.98,1.13,loop.approach):theft?.99:.91
      const wobble=reduce||r.calm?0:1
      const spin=won?depart:loop?.spin||0
      const sway=sin(1.97*time)*(.81+.3*round)*wobble*(1-.89*(cast?.strength||0))
      const shift=theft?1.73:0
      boss.set(sway+shift+depart*4.9-enter*4.45,3.54+.15*wobble*sin(now*3.1)+enter*3.2+depart*6-.32*hit,
        (battle?-8.45:loop?lerp(-10.2,-8.45,loop.approach):theft?-8.1:-11.8)-enter*7-depart*14-1.6*hit)
      if(cast){
        // Brace over the centre, punch down, then recoil against the pull.
        boss.x-=.33*cast.bank
        boss.y+=.21*cast.wind-.44*cast.slam+.17*cast.haul
        boss.z+=.52*cast.strength+.52*cast.slam-.27*cast.wind
      }
      const bonk=brag(r,boss)
      const gate=r.secrets?.gates.at(-1)
      if(loop&&gate){
        const gap=gate.at-d
        const avoid=smoothstep(gap,-3,6)*(1-smoothstep(gap,22,38))
        boss.x+=(gate.lane>0?-1:1)*avoid*1.95
        boss.y+=avoid*.79
      }
      root.scale.setScalar(size+.083*(cast?.strength||0))
      glow.position.copy(boss)
      glow.position.z-=1.31
      root.rotation.set(.075+.24*hit,-.12*sway-.17*shift,.097*cos(time*1.97)*wobble+.31*hit+spin*PI*2*wobble)
      let charge=loop?.charge||0
      for(const w of r.waves){
        if(w.hit||w.round&&w.round<=r.defeated)continue
        const until=(w.at-d)/r.speed
        if(until<-.075||until>w.warning)continue
        const wind=until/w.warning
        charge=max(charge,smoothstep(wind,.58,.78)*(1-smoothstep(wind,.85,1)))
        for(let i=0;i<w.danger.length;i++)balls[i].show(w.danger[i],until,time,boss,reduce,w.warning)
        if(w.round&&!w.done)globe.show(w.lane*LANE,d-w.at,now)
      }
      if(r.secrets?.tease&&theft&&wobble)root.rotation.z+=2*PI*smoothstep(d,12,23)
      villain.pose(now,{round,cast,panic:!!r.secrets&&r.feats.clean&&d>201&&d<221,hit:max(hit,bonk),charge,defeat:won?clamp(since,0,1):0,look:clamp((r.x-boss.x)/3,-1,1),reduce:!wobble})
      loop?.show(boss)
      if(!loop&&impact!==r.hitAt&&r.hitAt>0){
        impact=r.hitAt
        fx.burst(boss.x,boss.y,boss.z+1.3,'coin',26)
        fx.burst(boss.x,boss.y,boss.z+1.3,'snow',35)
        if(won)fx.burst(boss.x,boss.y,boss.z,'win',56)
      }
      if(r.shot){
        const age=time-r.throwAt
        if(previousShot!==r.shot){
          const color=r.shot.reserve?0xff9914:blue
          shot.material.color.setHex(r.shot.reserve?0xffcf39:0xf4ffff).multiplyScalar(2.1)
          trailGlow.material.color.setHex(color)
          for(const m of tail)m.material.color.setHex(color).multiplyScalar(2.2)
        }
        if(previousShot!==r.shot||age<=RELEASE)runner.throwOrigin.getWorldPosition(origin)
        previousShot=r.shot
        if(age>=RELEASE){
          const u=clamp((age-RELEASE)/(IMPACT-RELEASE),0,1)
          function point(m,v){
            m.visible=v>=0
            if(!m.visible)return
            where.set(boss.x,boss.y,boss.z+1.08)
            m.position.lerpVectors(origin,where,v)
            m.position.y+=3.8*v*(1-v)
          }
          point(shot,u)
          shot.scale.setScalar(1+u*1.05)
          for(let i=0;i<tail.length;i++){
            const t=1-i/tail.length
            point(tail[i],u-.028*(i+1))
            tail[i].scale.setScalar(t*(1+u*.53))
            tail[i].material.opacity=t*.69
          }
        }
      }
    }
    for(let i=0;i<gifts.length;i++){
      const m=gifts[i],s=i-1
      // The robot vacuums up the parcels, then drops its loot on defeat.
      const k=theft?1-clamp((d-i*1.85)/12,0,1):won?clamp((since-.14*i)/1.8,0,1):0
      m.visible=k>0&&k<1
      if(!m.visible)continue
      m.position.set(lerp(boss.x,s*3.4,k),lerp(3.41,.57,k)+(theft?1.6:2.9)*sin(k*PI),
        lerp(-8.1,-1.3,k)+i*.35)
      m.rotation.set(k*PI*1.5,.74*s+k*PI,.2*cos(4*now+i))
      m.scale.setScalar(smoothstep(k,0,.14)*(1-smoothstep(k,.85,1))*1.36)
    }
  }
}
