import * as T from 'three'
import {makeFlyingParcels} from './obstacles.js'
import {LANE,kinds} from './race.js'

const {PI,min,max,sin,cos,sqrt,abs}=Math
const {smoothstep,clamp}=T.MathUtils
const gravity=25
const launch=[3.87,4.52,5.63,5.12,6.08,5.88,5.49]
const distance=[4.91,4.43,3.55,3.23,2.62,4.08,1.98]

// Solve the first impact from y(t)=height + speed*t - g*t²/2. Each
// rebound loses energy. Reading the clock instead of integrating the
// particles means that redrawing a paused race never advances a bounce.
function arc(t,height,speed,restitution){
  const v=sqrt(speed*speed+2*gravity*height)
  t-=(speed+v)/gravity
  if(t<0)return -t*(v+.5*gravity*t)
  const kick=v*restitution
  if(t<2*kick/gravity)return t*(kick-.5*gravity*t)
  t-=2*kick/gravity
  return max(0,t*(kick*.36-.5*gravity*t))
}

// Reuse the same fragment mesh for snow chips on the lids and larger
// pieces of the boulder. Blue recesses make the irregular contour readable.
function clump(){
  const g=new T.IcosahedronGeometry(1,1)
  const p=g.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const f=sin(7*x+1.23*y)*cos(8*z-.53*x)
    const size=.96+.14*f
    p.setXYZ(i,x*size,y*size,z*size)
    colors.push(.75+.23*f,.88+.115*f,1)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Snow picked up by the runner. Local attachment points are on the crown
// and the sleeves. Once released, each tuft follows a world-space arc.
function snowTrail(runner,reduce,put,flakes,puffs){
  const tufts=[]
  for(const side of [-1,1]){
    function stick(hat,x,y,z,size){
      tufts.push({hat,side,size,local:new T.Vector3(x*side,y,z),
        origin:new T.Vector3(),release:(side>0?.365:.64)+(tufts.length%4-2)*.012})
    }
    stick(true,.224,.37,.14,.118)
    stick(true,.103,.38,.213,.096)
    stick(true,.284,.276,.223,.087)
    stick(true,.161,.299,.323,.063)
    stick(false,.342,.504,.069,.098)
    stick(false,.275,.535,.127,.073)
    stick(false,.383,.451,.077,.055)
  }
  const point=new T.Vector3()
  let event,previous=-1
  return (r,t)=>{
    if(event!==r.collision||t<previous){
      event=r.collision
      previous=-1
    }
    const motion=reduce?.51:1
    const entry=event.x
    // Two plumes peel away on either side of the opening. The contact
    // point trails behind while the runner continues up the street.
    const length=clamp(r.d-event.d,0,3)
    puffs.material.opacity=reduce?.29:.56
    for(let i=0;i<(reduce?8:24);i++){
      const side=i%2?1:-1
      const f=sin(i*3.76)
      const age=t-.008*i
      if(age<=0)continue
      const life=smoothstep(age,0,.053)*(1-smoothstep(age,.18,.52+.089*f))
      if(life<=0)continue
      const spread=1-Math.exp(-age*5.7)
      const x=entry+side*(.35+motion*spread*(1.73+.82*f))
      const y=arc(age,.46+.32*cos(i*3.1),motion*(4.17+2.64*sin(9*i)),.28)
      const z=length*.64-.57+.43*f
      const size=(.073+.043*sin(i*1.79))*life
      put(flakes,x,y+size,z,size*.88,size,size*1.12,i+age*7,i,age*8*side)
      if(i%4<2){
        const w=(.74+.63*spread)*life
        put(puffs,x,y*.69+.096,z-.14,w,w*1.27,1,-.38,0,i)
      }
    }
    if(previous<.69){
      runner?.head?.updateWorldMatrix(true,false)
      runner?.chest?.updateWorldMatrix(true,false)
    }
    // 14 tufts, up to 28 fine grains, 24 plume chips. Even when both
    // shakes overlap, this fits the existing 67-instance snow pool.
    for(let i=0;i<tufts.length;i++){
      const {hat,side,origin,local,release,size}=tufts[i]
      const elapsed=t-release
      if(elapsed>.53)continue
      const growth=smoothstep(t,hat?.07:.025,hat?.191:.148)
      if(!growth)continue
      if(previous<release){
        const node=hat?runner?.head:runner?.chest
        point.copy(local)
        if(node)point.applyMatrix4(node.matrixWorld)
        else point.set(local.x+r.x,local.y+(hat?1.59:.66)+(r.y||0),local.z)
        // Interpolate the release frame even on a slow phone. The
        // detached piece must not follow subsequent lane changes.
        if(elapsed>0&&previous>=.2)origin.lerp(point,(release-previous)/(t-previous))
        else origin.copy(point)
      }
      const a=max(0,elapsed),q=cos(2.784*i)
      const height=arc(a,origin.y,motion*(1.87+.82*q),.22)
      const x=origin.x+motion*side*a*(3.74+1.24*q)
      const z=origin.z+motion*a*(2.84+sin(i*4.1))
      const radius=size*growth*(1-smoothstep(a,.253,.515))
      if(radius<=0)continue
      put(flakes,x,height,z,radius*1.22,radius*.79,radius,.14+a*7,
        a*side*6,-side*(.42+a*9))
      if(!a||reduce)continue
      const dust=smoothstep(a,0,.034)*(1-smoothstep(a,.063,.274))
      if(!dust)continue
      if(i%2===0)put(puffs,x,height,z,.48*dust,.42*dust,1,-.38,0,i)
      const grain=.026*dust
      for(let j=-1;j<=1;j+=2){
        put(flakes,x+side*a*j*.98,height+a*(1.41+j*q),z+a*j*.81,
          grain,.76*grain,grain,i,j,3*a)
      }
    }
    previous=t
  }
}

export function makeImpact({scene,light,radial,reduce,runner}){
  const group=new T.Group()
  group.name='Осколки и посылки'
  group.visible=false
  scene.add(group)
  const stacks={zozo:makeFlyingParcels('zozo'),ww:makeFlyingParcels('ww'),heap:makeFlyingParcels('heap')}
  for(const stack of Object.values(stacks)){
    light.prepare(stack.model)
    group.add(stack.model)
  }
  const dummy=new T.Object3D()
  function batch(g,m,n){
    const obj=new T.InstancedMesh(g,m,n)
    obj.frustumCulled=false
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(obj)
    return obj
  }
  function put(obj,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z)
    dummy.scale.set(w,h,d)
    dummy.rotation.set(rx,ry,rz)
    dummy.updateMatrix()
    obj.setMatrixAt(obj.count++,dummy.matrix)
  }
  const flakes=batch(clump(),new T.MeshPhongMaterial({
    vertexColors:true,specular:0x96aaff,shininess:22
  }),67)
  const strips=batch(new T.BoxGeometry(),new T.MeshLambertMaterial(),30)
  const paper=[0xffdfa1,0xca8044,0xfffcf4,0xe89b5b,0xffcb7a]
  const tint=new T.Color()
  for(let i=0;i<30;i++)strips.setColorAt(i,tint.setHex(paper[i%paper.length]))
  const map=radial([[0,'#ffffffff'],[.31,'#eef5ffcc'],[.66,'#c7e4ff58'],[1,'#91ceff00']])
  const puffs=batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false
  }),24)
  const shadows=batch(new T.PlaneGeometry().rotateX(-PI/2),new T.MeshBasicMaterial({
    color:0x263679,opacity:.57,transparent:true,depthWrite:false,map
  }),7)
  const all=[flakes,strips,puffs,shadows]
  const rotation=new T.Matrix4()
  const trail=snowTrail(runner,reduce,put,flakes,puffs)

  function scatter(stack,t,offset){
    const dirs=stack.boxes
    for(let i=0;i<dirs.length;i++){
      const {joint,x,y,z,angle,tilt,w,h,d}=dirs[i]
      const side=Math.sign(x)
      const tier=i>>1
      const vy=launch[i]*(reduce?.76:1)
      const fall=sqrt(vy*vy+2*gravity*(y-h*.5))
      const landed=(fall+vy)/gravity
      const spin=min(t,landed)+.36*max(0,t-landed)
      const fade=1-smoothstep(t,landed+.19,landed+.42)
      const travel=(1-Math.exp(-1.85*t))*(reduce?.65:1)
      const dx=side*travel*distance[i]+offset*.47*travel
      const tumble=spin*(reduce?.35:1)
      joint.rotation.set((i%2?1:-1)*tumble*(2.15+.49*i),
        angle+side*tumble*(1.79+.41*i),
        tilt-side*tumble*(8.1-.73*i))
      // Height of the bottom corner of an oriented box relative to its
      // centre. Keeping it on the snow prevents clipping through the road.
      const a=rotation.makeRotationFromQuaternion(joint.quaternion).elements
      const support=.5*(w*abs(a[1])+h*abs(a[5])+d*abs(a[9]))
      const lift=arc(t,y-h*.5,vy,.42)
      const squash=.136*(1-smoothstep(abs(t-landed),0,.06))
      const size=max(.001,fade)
      joint.scale.set((1+squash*.5)*size,(1-squash)*size,size)
      const settle=smoothstep(t,0,.089)
      joint.position.set(x+dx,.012*settle+lift+(.5*h+settle*(support-h*.5))*size,
        z+travel*(.59+.42*(i%2)-tier*.94))
      const shadow=fade*max(.52,1-.28*lift)
      put(shadows,joint.position.x,.027,joint.position.z,1.91*w*shadow,1,1.42*d*shadow)
    }
  }

  function burst(r,event,age,snow,stack){
    const centre=event.lane*LANE
    const offset=clamp(centre-event.x,-1,1)
    // The impact pushes fragments along the road with the runner. Limit
    // motion into the camera so the next obstacle always remains visible.
    const delta=clamp((r.d-event.d)*.16,0,1.49)
    group.position.set(centre,0,(snow?0:-kinds[event.kind].depth)+delta)
    const t=age*(reduce?1.31:1)
    if(stack)scatter(stack,t,offset)

    const count=reduce?16:snow?67:32
    const spread=(1-Math.exp(-3.65*t))*(reduce?.55:1)
    for(let i=0;i<count;i++){
      const a=i*2.39996
      const q=sin(8.43*i+1.6)
      const side=sin(a)
      const power=4.7+2.81*cos(i*3.47)
      const fade=1-smoothstep(t,.48+q*.14,.83+q*.14)
      if(!fade)continue
      const large=snow&&i<14
      const size=(large?.242+q*.082:.079+q*.035)*fade
      const scale=large?.87:1.04
      const x=side*(.35+spread*(3.25+q)*scale)+.45*offset*spread
      const y=arc(t,snow?.75+.52*sin(i*3.76):.74+.61*sin(i*2.75),power,.39)
      const z=cos(a)*(.41+spread*.93)
      put(flakes,x,y+size,z,size*.91,size*.82,size*1.17,
        t*(7+q),a+t*8,a+q*t*5)
    }
    if(!snow)for(let i=0;i<(reduce?12:30);i++){
      const a=2.4*i
      const q=cos(1.7*i)
      const fade=1-smoothstep(t,.54+.15*q,.96+.15*q)
      if(!fade)continue
      const x=sin(a)*(.47+spread*(3.41+q))
      const y=.04+arc(t,1.08+q*.68,4.5+2.7*sin(i*4.85),.21)
      const w=(.18+.09*q)*fade
      put(strips,x,y,.36+cos(a)*(spread+.3),w,.012*fade,w*(i%3?.55:.23),
        a+sin(i+10*t)*1.95,t*8+q,t*(7+q*3))
    }
    // A soft plume blooms outwards, with a clear channel over the runner.
    puffs.material.opacity=(snow?.64:.42)*(1-smoothstep(t,.04,.57))
    if(puffs.material.opacity>0)for(let i=0;i<(reduce?6:snow?24:12);i++){
      const a=i*2.4
      const x=(i%2?1:-1)*(.18+.21*sin(a)+spread*(1.87+.51*sin(i*5.13)))
      const y=.51+.36*cos(a)+t*(1.56+sin(a))
      const size=(.78+1.15*spread+.47*sin(a))*(snow?1:.73)
      put(puffs,x,y,.19+.53*sin(a),size,size*.86,1,-.38,0,PI*age+a)
    }
  }

  return (r,now)=>{
    const event=r.collision
    const age=event?now-event.time:-1
    const snow=event?.kind==='snow'
    const drift=event?.kind==='drift'
    const stack=event&&stacks[event.kind]
    group.visible=age>=0&&age<1.23&&(snow||drift||!!stack)
    if(!group.visible)return
    for(const obj of all)obj.count=0
    stacks.zozo.model.visible=stack===stacks.zozo
    stacks.ww.model.visible=stack===stacks.ww
    stacks.heap.model.visible=stack===stacks.heap
    if(drift){
      group.position.set(0,0,0)
      trail(r,age)
    }else burst(r,event,age,snow,stack)
    for(const obj of all){
      obj.visible=obj.count>0
      obj.instanceMatrix.needsUpdate=true
    }
  }
}
