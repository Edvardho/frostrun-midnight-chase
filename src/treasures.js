import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {LANE} from './race.js'

const {PI,sin,cos}=Math
const {smoothstep,lerp}=T.MathUtils
const gold=0xffb320,honey=0xffdf62,red=0xef1635,rose=0xff288a,ice=0xfaffff
const fir=0x009466,aqua=0x00d7cf,navy=0x241948,blue=0x1362bb,copper=0xc65a19
const sides=[-1,1]
const enamel=()=>new T.MeshPhongMaterial({vertexColors:true,shininess:54,specular:0x705349})

// Bake each rigid figure into one indexed, vertex-coloured mesh. The small
// contour shapes can be non-indexed, the turned shapes share their vertices.
class Form {
  points=[]; normals=[]; colors=[]; triangles=[]
  add(g,color,x=0,y=0,z=0){
    const base=this.points.length/3, tint=new T.Color(color)
    const {position:p,normal:n}=g.attributes
    for(let i=0;i<p.count;i++){
      this.points.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z)
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i))
      this.colors.push(tint.r,tint.g,tint.b)
    }
    if(g.index)for(const i of g.index.array)this.triangles.push(base+i)
    else for(let i=0;i<p.count;i++)this.triangles.push(base+i)
  }
  ball(c,x,y,z,w,h=w,d=w,angle=0){
    const detail=w>.1?16:9
    this.add(new T.SphereGeometry(1,detail,detail*.625).scale(w,h,d).rotateZ(angle),c,x,y,z)
  }
  block(c,x,y,z,w,h,d,r=0,a=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    this.add(g.rotateZ(a),c,x,y,z)
  }
  turned(c,x,y,z,profile){
    this.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),c,x,y,z)
  }
  ring(c,x,y,z,r,w,h=r,a=0){
    this.add(new T.TorusGeometry(r,w,7,28).scale(1,h/r,1).rotateZ(a),c,x,y,z)
  }
  cord(c,r,points){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    this.add(new T.TubeGeometry(path,points.length*3,r,7),c)
  }
  relief(c,x,y,z,shape,depth=.04,bevel=.014){
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:8})
    this.add(g,c,x,y,z-depth*.5)
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.triangles)
    return g
  }
}

function star(b,x,y,z,size,c=gold){
  const shape=new T.Shape()
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=size*(i%2?.51:1)
    if(i===0)shape.moveTo(0,r)
    else shape.lineTo(r*sin(a),r*cos(a))
  }
  shape.closePath()
  b.relief(c,x,y,z,shape,.028,size*.075)
}

function bow(b,x,y,z,size,c){
  for(const s of sides){
    b.ring(c,x+s*.19*size,y+.076*size,z,.169*size,.047*size,.093*size,s*.38)
    b.block(c,x+s*.14*size,y-.115*size,z,.12*size,.31*size,.074*size,.016*size,s*.55)
  }
  b.ball(c,x,y,z+.042*size,.107*size,.088*size,.077*size)
}

function eyes(b,x,y,z,w){
  for(const s of sides){
    b.ball(navy,x+s*w,y,z,.041,.059,.038)
    b.ball(ice,x+s*w-.011,y+.025,z+.032,.014)
  }
}

const figures=[
  b=>{ // A wrapped present
    b.block(rose,0,-.116,0,.92,.72,.72,.089)
    b.block(red,0,.177,0,1.016,.226,.79,.056)
    b.block(gold,0,-.095,0,.173,.789,.8,.019)
    b.block(gold,0,-.095,0,1.018,.789,.137,.018)
    bow(b,0,.32,.187,1.21,honey)
    star(b,0,-.141,.435,.155,honey)
    return .349
  },
  b=>{ // Candy cane with alternating bands following the bend
    const path=new T.CurvePath()
    path.add(new T.LineCurve3(new T.Vector3(-.2,-.54,0),new T.Vector3(-.2,.25,0)))
    const arc=[]
    for(let i=0;i<=12;i++)arc.push(new T.Vector3(.08-.28*cos(i*PI/12),.25+.28*sin(i*PI/12),0))
    path.add(new T.CatmullRomCurve3(arc))
    path.add(new T.LineCurve3(arc.at(-1),new T.Vector3(.36,.138,0)))
    for(let i=0;i<15;i++){
      const segment=new T.CatmullRomCurve3([0,.5,1].map(t=>path.getPoint((i+t)/15)))
      b.add(new T.TubeGeometry(segment,5,.131,12),i%2?ice:red)
    }
    for(const t of [0,1])b.ball(red,...path.getPoint(t).toArray(),.131)
    bow(b,-.19,-.042,.157,.96,fir)
    return .644
  },
  b=>{ // Flared bell and its clapper
    b.turned(gold,0,0,0,[[0,-.387],[.48,-.387],[.51,-.326],[.36,-.14],[.328,.147],[.274,.309],[.147,.403],[0,.433]])
    b.turned(honey,0,0,0,[[.436,-.275],[.464,-.24],[.402,-.174],[.38,-.178]])
    b.ball(copper,0,-.41,0,.146)
    bow(b,0,.359,.245,1.07,red)
    star(b,0,.012,.346,.152,honey)
    return .434
  },
  b=>{ // Ice skate, with a curled toe on the blade
    b.cord(0xa6cbf9,.046,[[-.417,-.469,0],[.244,-.469,0],[.486,-.432,0],[.569,-.326,0]])
    for(const s of sides)b.block(blue,s*.254,-.335,0,.082,.226,.088,.017)
    b.block(navy,.017,-.225,0,.96,.094,.422,.037)
    b.block(ice,-.201,.13,0,.48,.649,.447,.113)
    b.block(ice,.036,-.052,0,.945,.321,.48,.122)
    b.block(aqua,-.21,.388,0,.557,.203,.506,.082)
    for(let i=0;i<3;i++)b.block(blue,-.095,.206-.103*i,.232,.173,.041,.026,.008,-.25)
    star(b,-.288,-.003,.259,.114,gold)
    return .485
  },
  b=>{ // Gingerbread with a piped edge
    const heart=new T.Shape().moveTo(0,.27)
    heart.bezierCurveTo(-.32,.725,-.95,.143,0,-.525)
    heart.bezierCurveTo(.95,.143,.32,.725,0,.27)
    b.relief(0xbd4d13,0,0,0,heart,.208,.057)
    const edge=heart.getSpacedPoints(32).map(p=>new T.Vector3(p.x*.9,p.y*.9,.164))
    b.add(new T.TubeGeometry(new T.CatmullRomCurve3(edge,true),72,.026,7,true),ice)
    star(b,0,.013,.193,.227,ice)
    b.ball(red,0,.035,.23,.071)
    for(const s of sides)b.ball(fir,s*.271,.181,.177,.056)
    return .345
  },
  b=>{
    b.turned(red,0,0,0,[[0,-.56],[.248,-.56],[.382,-.452],[.42,-.237],[.36,-.031],[.266,.091],[0,.18]])
    b.ball(red,0,.223,0,.353,.365,.329)
    b.ball(0xffcb96,0,.241,.229,.267,.239,.133)
    for(const s of sides){
      b.ball(copper,s*.097,.402,.285,.147,.079,.062,s*-.32)
      b.ball(rose,s*.164,.164,.331,.038,.03,.017)
      b.ball(fir,s*.18,-.284,.389,.073,.12,.038,-s*.55)
    }
    eyes(b,0,.238,.354,.091)
    b.cord(red,.013,[[-.053,.151,.353],[0,.13,.358],[.053,.151,.353]])
    for(let i=0;i<7;i++)b.ball(gold,.109*sin(i*2*PI/7),-.233+.109*cos(i*2*PI/7),.424,.063,.071,.036)
    b.ball(honey,0,-.233,.443,.068)
    return .574
  },
  b=>{
    b.block(copper,0,-.473,0,.212,.244,.22,.038)
    for(let i=0;i<3;i++){
      const r=.496-.087*i,y=i*.241-.392
      b.turned(i===1?0x00bc78:fir,0,y,0,[[0,0],[r*.9,0],[r,.069],[r*.77,.135],[0,.579]])
      for(let j=0;j<7;j++){
        const a=j*2*PI/7
        b.ball([red,gold,ice][(i+j)%3],.886*r*sin(a),y+.096,.886*r*cos(a),.059)
      }
    }
    star(b,0,.549,.046,.183)
    return .681
  },
  b=>{ // Samovar with blue enamel handles, tap, feet and chimney
    b.turned(copper,0,0,0,[[0,-.48],[.35,-.48],[.237,-.356],[.396,-.112],[.393,.224],[.31,.28],[0,.312]])
    b.turned(gold,0,0,0,[[.379,.159],[.41,.2],[.401,.261],[.287,.353],[.135,.364],[.126,.489],[.18,.516],[0,.536]])
    b.turned(gold,0,0,0,[[.35,-.196],[.414,-.115],[.411,-.044],[.372,-.023]])
    for(const s of sides){
      b.ring(blue,s*.421,.062,0,.143,.051,.157)
      b.ball(gold,s*.245,-.471,0,.092,.107,.079)
    }
    b.cord(gold,.045,[[0,-.089,.358],[0,-.09,.601],[0,-.224,.687]])
    b.block(blue,0,.015,.562,.224,.069,.076,.031)
    return .523
  },
  b=>{
    b.turned(aqua,0,0,0,[[0,-.51],[.191,-.483],[.371,-.327],[.452,-.123],[.436,.061],[.292,.29],[.051,.543],[0,.683]])
    eyes(b,0,-.106,.439,.138)
    b.ball(ice,-.234,.161,.266,.065,.132,.065,-.43)
    b.cord(navy,.023,[[-.074,-.228,.42],[0,-.265,.421],[.074,-.228,.42]])
    for(const s of sides)b.ball(rose,s*.241,-.213,.35,.059,.038,.047)
    return .574
  },
  b=>{
    b.ring(red,0,0,0,.464,.098)
    for(let i=0;i<3;i++)b.block(red,0,0,0,.093,.88,.107,.031,i*PI/3)
    b.ball(gold,0,0,0,.21,.21,.131)
    b.add(new T.CylinderGeometry(.098,.098,.061,6).rotateX(PI/2),navy,0,0,.128)
    for(let i=0;i<6;i++)b.ball(honey,.464*sin(i*PI/3),.464*cos(i*PI/3),.082,.041)
    return .528
  },
  b=>{
    b.turned(blue,0,0,0,[[0,-.505],[.399,-.505],[.401,-.426],[.313,-.309],[0,-.292]])
    b.turned(honey,0,0,0,[[0,-.314],[.302,-.314],[.342,.227],[0,.236]])
    b.turned(blue,0,0,0,[[0,.208],[.456,.208],[.444,.277],[.122,.461],[0,.476]])
    for(let i=0;i<6;i++){
      const a=PI*(i+.5)/3
      b.block(blue,.302*sin(a),-.042,.302*cos(a),.064,.608,.066,.015)
    }
    star(b,0,-.043,.338,.184,ice)
    return .469
  },
  b=>{
    b.ball(gold,0,-.207,0,.51,.349,.365)
    b.ball(gold,-.219,.14,.08,.314,.311,.291)
    b.ball(honey,.19,-.185,.298,.283,.135,.091,.341)
    b.ball(0xff7612,-.402,.071,.292,.23,.087,.134,-.092)
    eyes(b,-.267,.186,.347,.116)
    b.ball(red,-.193,.389,.061,.282,.252,.281)
    b.ball(ice,-.21,.36,.065,.324,.083,.301)
    b.ball(ice,.001,.568,.08,.125)
    return .603
  }
]

const models=new Map()
export function ornament(id){
  if(!models.has(id)){
    const b=new Form()
    const top=figures[id](b)
    b.block(gold,0,top+.036,0,.164,.094,.139,.032)
    b.ring(gold,0,top+.147,0,.095,.026)
    const g=b.geometry()
    g.center()
    const scale=1.43/g.boundingBox.getSize(new T.Vector3()).y
    g.scale(scale,scale,scale)
    models.set(id,g)
  }
  const toy=new T.Mesh(models.get(id),enamel())
  toy.name='Ornament-'+id
  return toy
}

const colors={mall:0xff4dd0,fair:0xff7434,sewer:0x26ffec}

// Keep the opening clear. Even the overhanging trim stays inside a single
// lane. All three entrances share the lock medallion and the guide lights.
function facade(road){
  const b=new Form(),bulbs=new Form()
  for(const s of sides){
    const x=s*1.168
    b.block(navy,x,.176,0,.303,.332,.466,.058)
    b.block(gold,x,.329,0,.288,.089,.419,.03)
    b.block(gold,x,3.187,0,.299,.098,.448,.031)
    if(road==='mall'){
      b.block(0x7f1979,x,1.719,0,.243,2.95,.284,.064)
      b.block(rose,x,1.719,.142,.162,2.9,.104,.046)
      bulbs.block(ice,x,1.737,.21,.066,2.75,.042)
    }else if(road==='fair'){
      for(let j=0;j<12;j++)b.add(new T.CylinderGeometry(.13,.13,.245,14),j%2?red:ice,x,.461+.242*j,0)
      b.ball(gold,x,3.52,0,.144)
    }else{
      b.add(new T.CylinderGeometry(.136,.136,3,14),blue,x,1.78,0)
      for(let j=0;j<4;j++)b.add(new T.CylinderGeometry(.156,.156,.116,14),copper,x,.618+.733*j,0)
      for(let i=0;i<6;i++)b.ball(ice,x-s*(i*.063),.179,.22,.123,.068+.087*sin(i*1.38),.104)
    }
  }
  if(road==='mall'){
    b.block(0x6a135f,0,3.441,0,2.594,.486,.46,.085)
    b.block(rose,0,3.602,0,2.495,.454,.493,.085)
    b.block(gold,0,3.33,.24,2.545,.092,.096,.033)
    for(const s of sides){
      bow(b,s*.734,3.734,.226,1.062,honey)
      star(b,s*1.13,3.46,.273,.113,ice)
    }
  }else if(road==='fair'){
    for(let i=-4;i<=4;i++){
      const c=i%2?ice:red
      const x=i*.282
      const triangle=new T.Shape().moveTo(x-.142,3.474).lineTo(x+.142,3.474).lineTo(0,4.119).closePath()
      b.relief(c,0,0,0,triangle,.409,.006)
      b.block(c,x,3.391,.02,.282,.206,.478,.02)
      b.ball(c,x,3.307,.02,.141,.136,.241)
    }
    b.block(gold,0,3.485,.257,2.61,.062,.047,.021)
    b.ball(gold,0,4.116,0,.099)
  }else{
    b.cord(blue,.136,[[-1.163,3.168,0],[-1.11,3.508,0],[-.859,3.72,0],[0,3.801,0],[.859,3.72,0],[1.11,3.508,0],[1.163,3.168,0]])
    b.block(copper,0,3.404,0,2.355,.285,.341,.086)
    for(const s of sides){
      b.ring(red,s*.789,3.525,.254,.233,.056)
      for(let i=0;i<3;i++)b.block(red,s*.789,3.525,.254,.052,.439,.049,0,i*PI/3)
      b.ball(gold,s*.789,3.525,.273,.081)
    }
  }
  const lock=3.749
  b.add(new T.CylinderGeometry(.39,.39,.166,36).rotateX(PI/2),gold,0,lock,.352)
  b.ring(honey,0,lock,.438,.359,.032)
  b.ball(navy,0,lock+.07,.442,.129,.129,.01)
  b.block(navy,0,lock-.113,.444,.133,.216,.018,.008)
  bulbs.ring(ice,0,lock,.421,.4,.037)
  for(let i=-5;i<=5;i++)bulbs.ball(ice,i*.22,3.207,.229,.05)
  for(const s of sides)for(let i=0;i<10;i++)bulbs.ball(ice,s*1.169,.482+i*.284,.227,.048)
  return [b.geometry(),bulbs.geometry()]
}

function arch(){
  const b=new Form()
  b.cord(ice,.036,[[-1.111,.06,0],[-1.111,2.948,0],[-1.034,3.112,0],[-.786,3.217,0],[.786,3.217,0],[1.034,3.112,0],[1.111,2.948,0],[1.111,.06,0]])
  for(const s of sides){
    b.ball(ice,1.11*s,.189,0,.076)
    b.ball(ice,1.11*s,2.943,0,.076)
  }
  return b.geometry()
}

// Each half retracts into its own side post. The centre is always open
// enough to see the prize, even before the automatic doors slide apart.
function curtain(road){
  const b=new Form()
  if(road==='mall'){
    b.block(0x68ddff,0,1.735,0,.691,2.94,.04,.018)
    b.block(ice,-.307,1.736,.047,.033,2.934,.035)
    b.block(gold,-.219,1.572,.062,.065,.431,.064,.03)
    for(let j=0;j<2;j++)b.block(ice,.01,2.5-j*.239,.033,.071,.601,.037,.006,-.73)
  }else if(road==='fair'){
    for(let j=0;j<4;j++){
      const x=-.22+j*.154
      b.ball(j%2?red:0xff5030,x,2.454,0,.144,.797,.152,.246)
      b.ball(red,x,.996,0,.135,.787,.124,-.194)
    }
    b.block(gold,0,1.685,0,.544,.148,.306,.069,.16)
  }else{
    for(let j=0;j<7;j++){
      b.block(j%2?0x1ac4ff:0x65fff8,-.275+j*.088,1.707,0,.103,3.069,.13,.039)
    }
  }
  return b.geometry()
}

function floorMarks(){
  const b=new Form()
  for(const s of sides){
    b.add(new T.BoxGeometry(.061,.026,7,1,1,14),ice,s*1.054,.058,-2.479)
    for(let i=0;i<4;i++){
      b.add(new T.BoxGeometry(.672,.024,.104).rotateY(-s*.486),ice,s*.295,.068,1.39-i*1.983)
    }
  }
  return b.geometry()
}

export function treasures({scene,runner,light,radial,fx,reduce}){
  const root=new T.Group()
  root.name='Secret passage'
  root.visible=false
  scene.add(root)
  const themes={}
  for(const road of Object.keys(colors)){
    const [frame,bulbs]=facade(road)
    themes[road]={frame,bulbs,drape:curtain(road)}
  }
  const soft=radial([[0,'#fff'],[.24,'#ffffffaa'],[.65,'#ffffff29'],[1,'#ffffff00']])
  function luminous(){
    return new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  }
  function add(g,m,x=0,y=0,z=0){
    const mesh=new T.Mesh(g,m)
    mesh.position.set(x,y,z)
    mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  }
  const metal=enamel()
  metal.transparent=true
  const frame=add(themes.mall.frame,metal)
  const bulbs=add(themes.mall.bulbs,luminous())
  const drapes=sides.map(()=>add(themes.mall.drape,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})))
  const tunnel=arch()
  const hoops=[0,2,4,6].map(d=>add(tunnel,luminous(),0,0,-d))
  const floor=add(floorMarks(),luminous())
  const lightPool=add(new T.PlaneGeometry(2.56,8,1,16).rotateX(-PI/2),new T.MeshBasicMaterial({
    map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),0,.052,-2.68)
  function halo(size,x,y,z){
    const m=add(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),x,y,z)
    m.renderOrder=-1
    return m
  }
  const beacon=halo(4.63,0,3.682,-.23)
  const aura=halo(3.36,0,1.65,-5.61)
  const toys=figures.map((_,id)=>{
    const toy=ornament(id)
    toy.visible=false
    toy.frustumCulled=false
    root.add(toy)
    return toy
  })
  light.prepare(root)
  // The other façades replace the geometry, retaining the lit material.
  for(const {frame:g} of Object.values(themes)){
    if(!g.attributes.surface)g.setAttribute('surface',new T.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count),1))
  }
  // Materials prepared by lighting() must also receive the street warp.
  // Keep the entire batch in the scene from the first frame onward.
  root.traverse(obj=>{obj.castShadow=false})
  const flecks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}),48)
  flecks.frustumCulled=false
  root.add(flecks)
  const dummy=new T.Object3D(),tint=new T.Color()
  let previous=null,taken=false
  return (r,now)=>{
    const gate=r.secrets?.gates?.find(g=>g.at>=r.d-6.7&&g.at<=r.d+57)
    root.visible=!!gate
    if(!gate){
      previous=null
      return
    }
    const distance=gate.at-r.d
    const toy=toys[gate.id]
    const theme=themes[gate.road]
    const time=reduce?0:now
    const glow=gate.golden?0xffbc22:colors[gate.road]
    const pulse=.5+.5*sin(time*5)
    const visibility=1-smoothstep(distance,48,57)
    const entry=visibility*smoothstep(distance,-.32,1.74)
    const opened=reduce?1:1-smoothstep(distance,5,21)
    if(previous!==gate){
      for(const obj of toys)obj.visible=false
      frame.geometry=theme.frame
      bulbs.geometry=theme.bulbs
      for(const mesh of drapes)mesh.geometry=theme.drape
      previous=gate
      taken=gate.taken
    }
    root.position.set(gate.lane*LANE,0,-distance)
    frame.visible=bulbs.visible=beacon.visible=entry>0
    metal.opacity=entry
    metal.depthWrite=entry>.95
    bulbs.material.color.set(gate.golden?gold:ice).multiplyScalar(2.54)
    bulbs.material.opacity=entry
    beacon.material.color.set(glow)
    beacon.material.opacity=entry*(.49+.18*pulse)
    for(const [i,s] of sides.entries()){
      const mesh=drapes[i]
      // On an outside lane the player looks through the inner edge. Open
      // that half first so that the toy is visible on the approach.
      const slide=s*gate.lane<0?lerp(.7,1,opened):opened
      mesh.visible=entry>0
      mesh.scale.x=s*lerp(1,.38,slide)
      mesh.position.x=s*lerp(.785,1.102,slide)
      mesh.material.opacity=entry*(gate.road==='mall'?.45:.84)
    }
    for(let i=0;i<hoops.length;i++){
      const hoop=hoops[i],z=distance+i*2
      hoop.visible=z>-.28
      hoop.material.opacity=visibility*smoothstep(z,-.28,1.4)*(.78+.18*sin(time*6+i))
      hoop.material.color.set(glow).multiplyScalar(gate.entered?3.7:2.16)
    }
    const exit=smoothstep(distance,-6.7,-4.7)
    floor.material.opacity=visibility*exit
    floor.material.color.set(glow).multiplyScalar(2.1)
    lightPool.material.color.set(glow)
    lightPool.material.opacity=visibility*exit*(.39+.135*pulse)
    const pickup=distance+5
    toy.visible=aura.visible=!gate.taken&&gate.entered!==false&&pickup>-.1
    toy.position.set(0,1.62+.086*sin(time*3.1),-5)
    toy.rotation.y=.51*sin(time*2.7)
    toy.rotation.z=.087*sin(time*3)
    toy.scale.setScalar(visibility*(1+.045*pulse+.18*smoothstep(distance,4,16)))
    aura.position.y=toy.position.y
    aura.material.color.set(gate.golden?honey:glow)
    aura.material.opacity=visibility*(.72+.21*pulse)
    if(gate.taken&&!taken&&!reduce)fx.burst(runner.root.position.x,runner.root.position.y+1.54,-.27,'coin',25)
    taken=gate.taken

    // Continuous glints follow the prize. The waterfall has a second set
    // of glints falling along its retracting edges instead of crossing lanes.
    const drops=gate.road==='sewer'
    const count=drops?48:30
    flecks.count=count
    for(let i=0;i<count;i++){
      const a=2.4*i+time,p=(i*.382+time*(i<30?.43:1.04))%1
      const s=i%2?1:-1
      let x,y,z
      if(i>=30){
        x=drapes[s===1?1:0].position.x+s*(-.102+.122*sin(i*.88))
        y=.18+3.03*(1-p)
        z=.096+.066*cos(a)
      }else if(i<14){
        x=.886*sin(a)
        y=1.62+.903*cos(a)
        z=-4.854+.227*cos(a*3)
      }else{
        x=s*(1.008+.06*sin(a))
        y=.288+2.68*p
        z=-6*((.161*i+time*.56)%1)
      }
      const show=i<14?(toy.visible?1:0):smoothstep(distance-z,-.24,.8)
      const w=show*visibility*(.013+.041*sin(p*PI))
      dummy.position.set(x,y,z)
      dummy.scale.set(w,w*(i<30?1.86:3.58),w)
      dummy.rotation.z=i<30?.46*sin(a):0
      dummy.updateMatrix()
      flecks.setMatrixAt(i,dummy.matrix)
      flecks.setColorAt(i,tint.set(i%3?ice:glow).multiplyScalar(2.53))
    }
    flecks.instanceMatrix.needsUpdate=true
    flecks.instanceColor.needsUpdate=true
  }
}
