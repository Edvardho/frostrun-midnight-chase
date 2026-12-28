import * as T from 'three'
import {Part,animateObstacle} from './obstacles.js'
import {BAT_BEAT} from './race.js'
import {moveDelivery} from './delivery-motion.js'

const {sin,cos,abs,min,max,sqrt}=Math
const {smoothstep}=T.MathUtils
const width=.52,height=.369,depth=.391
const gravity=27

// Small parcels share a single batch per wrapping. Both sides carry a
// shipping label so they still read as parcels while tumbling.
function carton(paper,tape,edge){
  const b=new Part()
  const w=width,h=height,d=depth
  b.box(paper,0,h*.48,0,w-.014,h*.94,d-.012,.028)
  b.box(edge,0,h-.065,0,w,.018,d,.007)
  b.box(paper,0,h-.029,0,w,.058,d,.016)
  b.box(tape,-.113,h*.5,0,.082,h+.005,d+.004,.003)
  b.box(tape,0,h+.001,0,w-.008,.005,.063)
  for(const s of [-1,1]){
    b.box(tape,s*(w*.5-.004),h-.059,0,.011,.119,.063)
    const z=s*d*.5
    b.box(0xfffaf0,.079*s,.179,z,.21,.124,.007)
    for(let i=0;i<8;i++)b.box(0x333353,(.003+i*.016)*s,.191,z+.005*s,i%3?.006:.012,.056,.003)
    b.box(edge,.036*s,.146,z+.005*s,.082,.009,.003)
    b.box(0xf35033,.153*s,.181,z+.005*s,.033,.077,.003)
    const x=s*(w*.5-.006)
    for(const i of [-1,1]){
      b.box(edge,x,.163,.047*i,.008,.113,.015)
      for(const j of [-1,1])b.box(edge,x,.207,.047*i+j*.016,.008,.052,.014).rotation.x=j*.76
    }
    b.box(edge,x,.092,0,.008,.017,.155)
  }
  const geo=b.bake().children[0].geometry
  geo.translate(0,-h/2,0)
  return geo
}

// Time, side, lateral speed, lift, depth velocity, scale. The two extra
// pieces only come out on a bat hit. Times are on the simulation clock.
const spread=[
  [.080, 1,4.2,5.75,3.8,1.08],
  [.123,-1,4.8,7.24,2.1,1],
  [.181, 1,2.2,7.77,1.8,.85],
  [.259,-1,3.7,5.05,4.3,1.12],
  [.091,-1,2.1,6.20,4.8,.82],
  [.231, 1,5.6,6.71,2.8,.97]
]

export function deliveryCargo(scene,light,reduce,radial){
  const cache=new WeakMap()
  const material=new T.MeshPhongMaterial({vertexColors:true,shininess:19,specular:0x322235})
  function batch(geometry,material){
    const m=new T.InstancedMesh(geometry,material,12)
    m.frustumCulled=false
    m.visible=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const boxes=[
    batch(carton(0xf6b961,0xf3374e,0x793f2c),material),
    batch(carton(0xe4a055,0x1497fe,0x653437),material),
    batch(carton(0xffc073,0xffdf37,0x6a3b25),material)
  ]
  for(const m of boxes)light.prepare(m)
  const shadow=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:radial([[0,'#1c295ff9'],[.46,'#23286591'],[1,'#40559700']]),
    transparent:true,depthWrite:false,opacity:.65
  }))
  const all=[...boxes,shadow]
  const obj=new T.Object3D()
  function place(mesh){
    obj.updateMatrix()
    mesh.setMatrixAt(mesh.count++,obj.matrix)
  }
  // Sample the *actual* skeleton at the release instants, independent of
  // frame rate. The view immediately restores the pose for the current time.
  function launch(model,o,hit,restYaw,portrait){
    const items=[]
    const n=reduce?2:hit.bat?6:4
    for(let i=0;i<n;i++){
      const [age,side,speed,rise,forward,size]=spread[i]
      const sign=side*hit.dir
      const pose={...hit,age,reduce}
      const travel=moveDelivery(model,o,pose,restYaw,portrait)
      animateObstacle(model,hit.time+age,travel,BAT_BEAT+age,pose)
      const outlet=model.userData.rig.cargo
      const start=outlet.localToWorld(new T.Vector3(sign*.225,-.033,.061*cos(i*4)))
      const spin=outlet.getWorldQuaternion(new T.Quaternion())
      const vx=(sign*speed+hit.dir*.34)*(hit.bat?1.09:1)*(1-.32*portrait)
      const vy=rise*(hit.bat?1.05:1)
      const amp=reduce?.37:1
      items.push({start,spin,age,sign,vx:vx*amp,vy:vy*amp,vz:forward*amp,size})
    }
    cache.set(hit,items)
    return items
  }
  const axis=new T.Euler()
  function show(model,o,reaction,restYaw,portrait){
    const hit=o.deliveryHit
    const list=cache.get(hit)||launch(model,o,hit,restYaw,portrait)
    for(let i=0;i<list.length;i++){
      const {start,spin,age,sign,vx,vy,vz,size}=list[i]
      const t=reaction.age-age
      if(t<0)continue
      const fallSpeed=sqrt(vy*vy+2*gravity*max(0,start.y-.23*size))
      const landed=(vy+fallSpeed)/gravity
      const bounce=t-landed
      const end=1-smoothstep(bounce,.121,.317)
      if(!end)continue
      const k=size*smoothstep(t,0,.048)*end
      const spinTime=(min(t,landed)+.36*max(0,bounce))*(reduce?.18:1)
      axis.set((i%2?1:-1)*spinTime*(7.3-i*.52),sign*(3.52+i*.48)*spinTime,sign*(6.75+.7*i)*spinTime)
      obj.scale.set(1,1,1)
      obj.quaternion.setFromEuler(axis).multiply(spin)
      obj.updateMatrix()
      const a=obj.matrix.elements
      const squash=.174*(1-smoothstep(abs(bounce),0,.049))
      const sy=k*(1-squash),sx=k*(1+.5*squash)
      const support=.5*(sx*(width*abs(a[1])+depth*abs(a[9]))+sy*height*abs(a[5]))
      const lift=bounce<0?max(0,start.y+vy*t-.5*gravity*t*t-.23*size):
        max(0,bounce*(.31*fallSpeed-.5*gravity*bounce))
      const distance=min(t,landed)+.63*max(0,bounce)
      const x=start.x+vx*distance,z=start.z+vz*distance+1.67*t*t
      obj.position.set(x,support+lift+.018,z)
      obj.scale.set(sx,sy,sx)
      place(boxes[i%3===0?0:o.kind==='blue'?1:2])
      const shade=k*max(.22,1-lift*.27)
      obj.rotation.set(0,0,0)
      obj.position.set(x,.04,z)
      obj.scale.set(.94*shade,1,.75*shade)
      place(shadow)
    }
  }
  return {
    begin(){for(const m of all)m.count=0},
    show,
    end(){for(const m of all){
      m.visible=m.count>0
      if(m.visible)m.instanceMatrix.needsUpdate=true
    }}
  }
}
