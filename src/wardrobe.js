import * as T from 'three'
import {Shapes} from './actors.js'
import {ornament} from './treasures.js'

const {PI,sin,cos}=Math
const white=0xfffbdf,navy=0x10254d,gold=0xffae0c,teal=0x04ca91,red=0xf32948
const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:38,specular:0x684570})
const ring=(b,c,x,y,z,r,w,rx=0,ry=0)=>b.add(new T.TorusGeometry(r,w,8,32),c,x,y,z,rx,ry)
const cone=(b,c,x,y,z,w,h,rz=0)=>b.add(new T.ConeGeometry(w,h,16),c,x,y,z,0,0,rz)

function accessories(id){
  const hat=new Shapes(4),bag=new Shapes(5)
  for(const s of [-1,1]){
    if(id===1){
      cone(hat,white,s*.28,.39,.026,.097,.275,-s*.44)
      ring(hat,gold,s*.244,.302,.026,.087,.019,PI/2)
      for(let j=0;j<3;j++)
        bag.ball(j%2?0x00a069:teal,s*(.259+.037*j),.18+j*.062,.362,.063,.133,.035,0,0,-s*.69)
    }else if(id===2){
      hat.ball(white,s*.374,.038,.018,.101,.153,.143)
      hat.ball(navy,s*.437,.042,.018,.053,.106,.114)
      hat.ball(0x29ddfe,s*.468,.042,.018,.031,.064,.069)
      bag.block(white,s*.199,.227,.403,.122,.325,.135,.05)
      cone(bag,0x3371be,s*.199,.062,.403,.086,.128)
      ring(bag,0x37edff,s*.199,.054,.403,.061,.012,PI/2)
    }else if(id===3){
      hat.ball(0xc76622,s*.265,.35,.085,.138,.141,.078)
      ring(hat,white,s*.265,.35,.142,.094,.018)
      hat.ball(red,s*.265,.35,.167,.046)
      bag.ball(white,s*.112,.28,.472,.134,.112,.045)
      bag.ball(0xd96823,s*.112,.28,.499,.124,.095,.035)
      bag.ball(navy,s*.075,.302,.534,.017)
      bag.ball(red,s*.129,.266,.531,.023)
    }else if(id===4){
      hat.ball(white,s*.139,.298,-.228,.128,.139,.11)
      hat.ball(navy,s*.115,.311,-.328,.04,.055,.024)
      bag.ball(navy,s*.24,.216,.375,.097,.182,.06,0,0,s*.44)
      bag.ball(white,s*.066,.271,.523,.104,.144,.045)
      bag.ball(navy,s*.064,.313,.563,.023)
      bag.ball(gold,s*.073,.116,.524,.071,.032,.04)
    }else{
      for(let j=1;j<=3;j++)bag.ball(gold,s*(.14+j*.039),.175+j*.054,.452,.044,.111,.032,0,0,-s*.71)
    }
  }
  if(id===1){
    for(let i=0;i<4;i++)cone(hat,gold,0,.532-i*.074,.09+.092*i,.076,.181)
  }else if(id===2){
    hat.ball(0x17296b,0,.264,-.214,.337,.146,.173)
    ring(hat,0x53e6ff,0,.26,.026,.369,.021,PI/2)
    hat.ball(white,.13,.314,-.365,.086,.016,.018,0,0,.18)
  }else if(id===3){
    for(let i=-3;i<=3;i++)bag.ball(white,.014*i,.236+i*i*.002,.542,.01)
    hat.ball(white,0,.424,.02,.208,.051,.19)
    hat.ball(red,0,.496,.04,.099)
  }else if(id===4){
    hat.ball(gold,0,.253,-.345,.093,.05,.077)
    bag.ball(gold,0,.263,.577,.05,.027,.039)
  }else{
    ring(hat,gold,0,.304,0,.342,.042,PI/2)
    for(let i=0;i<9;i++){
      const a=i*PI*2/9
      cone(hat,gold,.34*sin(a),.391,.34*cos(a),.097,.21)
      hat.ball(i%2?0x39eefe:red,.34*sin(a),.49,.34*cos(a),.034)
    }
    bag.star(white,0,.294,.499,.153,.021)
    bag.star(gold,0,.294,.54,.124,.012)
  }
  return {hat,bag}
}

// Recolour only the original wool and leather panels. Never tint the face,
// embroidered motifs or metallic clasps, and always restore the original RGB.
export function wardrobe(runner,scene,light){
  const pieces=new Map(),toys=new Map()
  const cap=runner.head.children.find(o=>o.userData.cap)
  const leather=runner.bag.children[0]
  const parts=[cap,leather].map(o=>({attr:o.geometry.attributes.color,rgb:o.geometry.attributes.color.array.slice()}))
  const palette=[[0,0],[0x00b672,0x187852],[0xb5e7ff,0x2d6cdb],[0xdc701a,0x80322c],[navy,navy],[0x8529cf,0xffb618]]
  let active=0,displayed
  function dress(id){
    if(active===id)return
    if(id&&!pieces.has(id)){
      const {hat,bag}=accessories(id)
      const meshes=[hat.attach(runner.head,enamel),bag.attach(runner.bag,enamel)]
      for(const m of meshes)light.prepare(m)
      pieces.set(id,meshes)
    }
    for(const [k,pair] of pieces)for(const m of pair)m.visible=k===id
    runner.pom.visible=id===0||id===4
    parts.forEach(({attr,rgb},i)=>{
      const tone=new T.Color(palette[id][i])
      attr.array.set(rgb)
      if(id)for(let k=0;k<rgb.length;k+=3){
        if(rgb[k]>rgb[k+1]*2.6&&rgb[k+1]<.33&&rgb[k+2]<.095){
          attr.array[k]=rgb[k]*tone.r
          attr.array[k+1]=rgb[k]*tone.g
          attr.array[k+2]=rgb[k]*tone.b
        }
      }
      attr.needsUpdate=true
    })
    active=id
  }
  return (r,now)=>{
    dress(r.look||0)
    if(displayed)displayed.visible=false
    const stage=r.showroom
    if(stage?.tab!==1)return
    const {chosen,mask}=stage
    if(!toys.has(chosen)){
      const mesh=ornament(chosen)
      light.prepare(mesh)
      toys.set(chosen,mesh)
      scene.add(mesh)
    }
    displayed=toys.get(chosen)
    displayed.visible=true
    displayed.material.color.setHex(mask&1<<chosen?0xffffff:0x829dda)
    displayed.rotation.y=r.calm?0:.53*sin(now*1.6)
    displayed.position.y=1.27+(r.calm?0:.07*sin(now*2))
  }
}

export function antics(body){
  const helmet=new Shapes(5),boat=new Shapes(5),panel=new Shapes(5)
  helmet.ball(0x1870cb,0,.71,0,1.31,.573,.865,0,0,0,28)
  helmet.block(navy,0,.688,.796,2.38,.156,.208,.067)
  helmet.block(white,0,.754,.818,2.26,.089,.222,.037)
  helmet.star(gold,0,.96,.819,.188,.024)
  for(const s of [-1,1]){
    helmet.ball(0x126ed8,1.147*s,.35,.19,.175,.42,.45)
    helmet.ball(white,1.209*s,.352,.291,.122,.33,.396)
    for(let j=0;j<3;j++)helmet.ball(navy,s*(.61+j*.161),.912,.733,.049,.103,.071)
  }
  ring(boat,0xffc42a,0,-.8,0,1.144,.294,PI/2)
  boat.ball(0xffcb22,0,-.56,1.19,.49,.468,.441)
  boat.ball(0xff6419,0,-.648,1.584,.26,.098,.21)
  for(const s of [-1,1]){
    boat.ball(navy,s*.203,-.463,1.56,.058,.081,.047)
    boat.ball(white,s*.204,-.443,1.604,.019)
  }
  panel.block(navy,0,0,0,1.31,.54,.27,.078)
  for(let i=-2;i<=2;i++)panel.ball(i%2?red:gold,.216*i,.212,.08,.096)
  const a=helmet.attach(body,enamel),b=boat.attach(body,enamel),c=panel.attach(body,enamel)
  return (r,now)=>{
    const s=r.secrets
    a.visible=!!s?.helmet
    b.visible=!!s?.duck&&!!r.chapter
    c.visible=!!s&&r.feats.clean&&r.d>201&&r.d<221
    if(c.visible){
      c.position.set(0,-.81,1)
      c.rotation.x=r.calm?.21:.27+.13*sin(27*now)
    }
  }
}

// The sign swings from the roadside bracket. The fixed pole stays off
// the three lanes, and the reaction is timed by distance even on pause.
export function boast(scene,fx){
  const rig=new T.Group()
  const post=new Shapes(4),sign=new Shapes(4),spark=new Shapes(4)
  const pole=(x,y,len,rz=0)=>post.add(new T.CylinderGeometry(.083,.098,len,9),navy,x,y,0,0,0,rz)
  pole(4.81,2.96,5.92)
  pole(3.21,5.84,3.54,PI/2)
  post.ball(gold,4.81,6.03,0,.189)
  post.block(white,3.23,5.93,0,3.41,.112,.187,.041)
  post.attach(rig,enamel)
  for(const s of [-1,1])sign.block(gold,.332*s,-.423,0,.056,.865,.068,.018)
  sign.ball(white,0,-1.47,0,.886,.886,.115)
  sign.ball(0x0156d3,0,-1.47,.026,.813,.813,.119)
  for(let i=0;i<3;i++)sign.block(white,0,-1.47,.16,.087,1.26,.051,.022,PI/3*i)
  for(let i=0;i<6;i++){
    const a=PI*i/3
    sign.ball(white,.514*sin(a),-1.47+.514*cos(a),.177,.083)
  }
  const flap=sign.attach(rig,enamel)
  flap.position.set(2.18,5.84,0)
  scene.add(rig)
  spark.star(0xffcf14,0,0,0,.25,.04)
  const first=spark.attach(scene,new T.MeshBasicMaterial({vertexColors:true}))
  const stars=[first,first.clone(),first.clone(),first.clone()]
  scene.add(...stars.slice(1))
  let bumped
  return (r,boss)=>{
    const u=r.d-12
    const on=!!r.secrets?.tease&&u<17&&!r.calm
    rig.visible=on
    for(const o of stars)o.visible=on&&u>=0&&u<10
    if(!on)return 0
    rig.position.z=r.d-21
    flap.rotation.x=u<0?0:1.52*sin(.69*u)*Math.exp(-u*.21)
    if(u<0)return 0
    const t=T.MathUtils.smoothstep(u,0,3.9)
    boss.y-=.51*(1-T.MathUtils.smoothstep(u,1.8,7.3))
    if(bumped!==r&&u<1.6){
      bumped=r
      fx.burst(boss.x,4.36,boss.z+.3,'snow',19)
    }
    for(const [i,o] of stars.entries()){
      const a=PI*.5*i+.73*u
      o.position.set(boss.x+1.23*sin(a),boss.y+1.36+cos(2*a)*.183,boss.z+.91*cos(a))
      o.rotation.z=.422*u
      o.scale.setScalar(1-T.MathUtils.smoothstep(u,6,10))
    }
    return 1-t
  }
}
