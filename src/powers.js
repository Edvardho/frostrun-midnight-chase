import * as T from 'three'
import {onRoad} from './split.js'
import {makeBat} from './bat.js'
import {BAT_BEAT,LANE} from './race.js'

const {PI, sin, cos, min}=Math
const {smoothstep}=T.MathUtils
const glow=(color,power=1,options={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),...options})
const pearl=new T.MeshPhongMaterial({color:0xf9fcff,specular:0x70849c,shininess:30})
const candy=new T.MeshPhongMaterial({color:0xff0f30,specular:0x774552,shininess:42})
const brass=new T.MeshPhongMaterial({color:0xffae0d,specular:0xd38c46,shininess:36})
function add(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
function magnet(parent){
  const u=new T.Shape()
  u.moveTo(-.536,.206)
  u.lineTo(-.536,-.035)
  u.absarc(0,-.035,.536,PI,2*PI)
  u.lineTo(.536,.206)
  u.lineTo(.277,.206)
  u.absarc(0,-.035,.277,0,-PI,true)
  u.lineTo(-.277,.206)
  u.closePath()
  add(parent,new T.ExtrudeGeometry(u,{depth:.208,bevelThickness:.045,bevelSize:.034,bevelSegments:4}),candy,0,0,-.12)
  for(const x of [-.407,.407]){
    add(parent,new T.BoxGeometry(.313,.26,.282),pearl,x,.38)
    add(parent,new T.BoxGeometry(.34,.077,.32),brass,x,.24)
  }
  parent.rotation.z=-.37
}

// One copy of each medallion. Like items are always more than one view apart.
function token(scene,kind,radial,light){
  const root=new T.Group(),face=new T.Group(),item=new T.Group()
  const bat=kind==='bat'
  const color=bat?0xffd21a:0x33ffff
  const bloom=bat?'#ffd84a':'#57efff'
  const inner=radial([[0,bat?'#3fccff':'#dd82ff'],[.47,bat?'#1272d8':'#743bee'],[.91,'#081769'],[1,'#0c0c5d']])
  const halo=radial([[0,bloom+'ff'],[.49,bloom+'99'],[.74,bloom+'26'],[1,bloom+'00']])
  const haze=glow(0xffffff,1.4,{map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  add(face,new T.PlaneGeometry(3.55,3.55),haze,0,0,-.25)
  add(face,new T.CircleGeometry(.876,56),glow(0xffffff,1.04,{map:inner}),0,0,-.154)
  add(face,new T.TorusGeometry(.863,.075,10,56),bat?brass:pearl,0,0,-.108)
  add(face,new T.TorusGeometry(.868,.038,8,56),glow(color,1.82),0,0,-.046)
  add(face,new T.TorusGeometry(.79,.012,6,56),glow(0xfffdb1,1.8),0,0,-.1)
  const blink=glow(0xfff9d1,2.4)
  const dust=[]
  const cut=new T.OctahedronGeometry(.073)
  for(let i=0;i<6;i++)dust.push(add(face,cut,blink))
  const pool=add(root,new T.PlaneGeometry(2.75,2.05),glow(color,1.1,{map:halo,transparent:true,depthWrite:false}),0,.051,0)
  pool.rotation.x=-PI/2
  if(bat){
    const model=makeBat()
    model.position.y=-.63
    item.add(model)
    item.rotation.z=-.69
    item.scale.set(1.71,1.27,1.51)
  }else magnet(item)
  item.position.z=.103
  face.add(item)
  root.add(face)
  scene.add(root)
  light.prepare(item)
  root.visible=false
  return {root,show(x,z,time){
    root.position.set(x,0,z)
    root.visible=true
    root.scale.setScalar(1-smoothstep(-z,36,49))
    face.position.y=1.31+.096*sin(3.79*time)
    face.rotation.set(-.078,.26*sin(2.67*time),.066*cos(3.7*time))
    item.rotation.y=.27*sin(time*4)
    for(let i=0;i<dust.length;i++){
      const a=i*PI/3+time*1.17, k=.7+.53*sin(7*time+i*3)
      dust[i].scale.set(k*.8,k*1.7,k*.8)
      dust[i].position.set(1.05*cos(a),1.05*sin(a),.12)
    }
  }}
}

// A tapered ribbon sampled at the actual tip of the bat, including during
// jumps, lane changes and a cancelled wind-up. The oldest points fade first.
function streak(scene,runner){
  const size=12,geo=new T.BufferGeometry(),idx=[]
  const xyz=new T.BufferAttribute(new Float32Array(size*3*3),3)
  const colors=new T.BufferAttribute(new Float32Array(size*3*4),4)
  for(let i=0;i<size-1;i++){
    for(let k=i*3;k<i*3+2;k++)idx.push(k,k+1,k+3,k+3,k+1,k+4)
  }
  geo.setIndex(idx)
  geo.setAttribute('position',xyz)
  geo.setAttribute('color',colors)
  const trail=add(scene,geo,glow(0xffffff,1,{vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}))
  trail.frustumCulled=false
  const samples=Array.from({length:size},()=>({p:new T.Vector3(),time:-10}))
  return (time,age)=>{
    trail.visible=false
    if(age<.048||age>.35){samples.forEach(s=>s.time=-10);return}
    if(age<=.226&&samples[0].time!==time){
      const current=samples.pop()
      current.time=time
      runner.batTip.getWorldPosition(current.p)
      samples.unshift(current)
    }
    let i=0
    for(const {p,time:t} of samples){
      const k=1-(time-t)/.125
      if(k<=0||k>1)break
      for(const j of [0,1,2]){
        xyz.setXYZ(i,p.x,p.y+(j-1)*.244*k,p.z+(1-j)*.08*k)
        if(j===1)colors.setXYZW(i,2.7,1.98,.52,.97*k)
        else colors.setXYZW(i,1,.14,.008,.015*k)
        i++
      }
    }
    if(i<6)return
    trail.visible=true
    geo.setDrawRange(0,(i/3-1)*12)
    xyz.needsUpdate=colors.needsUpdate=true
  }
}

export function powerEffects(scene,runner,radial,light,reduce){
  const pickups={bat:token(scene,'bat',radial,light),magnet:token(scene,'magnet',radial,light)}
  const ribbon=streak(scene,runner)
  const wave=new T.Group(),field=new T.Group()
  const fade={transparent:true,depthWrite:false}
  const bright=glow(0xffeb68,2.1,fade)
  const rim=add(wave,new T.TorusGeometry(.93,.027,6,44),bright)
  const sparks=new T.OctahedronGeometry(1)
  for(let i=0;i<13;i++){
    const a=2*PI*i/13,len=.81+.18*sin(i*7.9)
    const s=add(wave,sparks,bright,len*cos(a),len*sin(a))
    s.rotation.z=a
    s.scale.set(i%2?.31:.23,.048,.045)
  }
  const arc=new T.TorusGeometry(.947,.019,6,32,1.64)
  for(let j=0;j<3;j++){
    const mat=glow(j===1?0xb794ff:0x55ffff,2.14,fade)
    const m=add(field,arc,mat)
    m.rotation.set(PI/2,.32*cos(j*2.08),j*2.08)
    const dot=add(m,sparks,mat,.947)
    dot.scale.set(.05,.101,.054)
  }
  const pulse=new T.Group()
  const comet=glow(0xffda49,2.1,fade)
  const center=glow(0xfffce1,2.26,fade)
  const hoop=new T.TorusGeometry(1,.052,6,36)
  const spark=add(pulse,sparks,center)
  spark.scale.set(.16,.16,.51)
  for(let i=0;i<3;i++){
    const ring=add(pulse,hoop,i===0?center:comet,0,0,i*.43)
    ring.scale.setScalar(.52-i*.14)
    ring.rotation.x=.1*i
  }
  scene.add(wave,field,pulse)
  const origin=new T.Vector3()
  let launch=null
  return (r,time,age,fork)=>{
    for(const k in pickups)pickups[k].root.visible=false
    for(const p of r.pickups){
      if(p.at>r.d+49)break
      if(p.picked||p.at<r.d-.55||p.kind==='bat'&&r.bat)continue
      const turn=fork?.path&&p.at>fork.gate.at
      if(turn&&!fork.district)continue
      const pickup=pickups[p.kind]
      pickup.show(p.lane*LANE,r.d-p.at,time)
      if(turn){
        onRoad(fork.path,pickup.root.position)
        pickup.root.scale.multiplyScalar(smoothstep(fork.delta,0,2.4))
      }
    }
    ribbon(time,reduce?10:age)
    field.visible=r.magnet>0&&!r.done
    if(field.visible){
      field.position.set(r.x,.77+.15*sin(time*3.1)+r.y,-.06)
      field.rotation.y=reduce?0:-time*4.77
      for(const m of field.children)m.material.opacity=.86*min(1,r.magnet*2)
    }
    // The bright front reaches the moving target exactly at impact. Keep
    // the launch point fixed as the character finishes the follow-through.
    const projectile=r.pending
    pulse.visible=!!(projectile?.flight&&age>=BAT_BEAT)
    if(pulse.visible){
      if(launch!==projectile){
        runner.batTip.getWorldPosition(origin)
        launch=projectile
      }
      const t=min(1,(age-BAT_BEAT)/projectile.flight)
      const p=origin
      const dx=projectile.lane*LANE-p.x,dy=(r.swingLow?.63:1.26)-p.y
      const dz=(r.d-projectile.at)*projectile.motion-p.z+.25
      pulse.position.set(p.x+t*dx,p.y+t*dy,p.z+t*dz)
      pulse.rotation.set(0,0,t*PI/2)
      pulse.scale.setScalar(.64+t*.85)
    }
    const since=time-r.impactAt
    wave.visible=since>=0&&since<.345&&!reduce
    if(wave.visible){
      const u=since/.345
      const o=r.lastImpact
      wave.position.set(o.lane*LANE,r.swingLow?.68:1.26,o.impactZ+.42)
      wave.scale.setScalar(.32+1.23*(1-(1-u)**3))
      bright.opacity=1-smoothstep(u,.03,1)
      rim.rotation.x=.12
    }
  }
}
