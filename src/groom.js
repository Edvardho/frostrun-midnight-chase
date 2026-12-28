import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI,max,min,pow}=Math
const TAU=2*PI
const {smoothstep}=T.MathUtils
const vec=(x,y,z)=>new T.Vector3(x,y,z)

// The guide runs root to tip. Carry an orthogonal frame along the guide so
// the fibres and the anisotropic highlight follow even a tight upward curl.
// Each satellite has its own parting, length and bend near the free end.
export function groomLock(points,width,depth,{tint=0x5b2a1b,normal=[0,0,1],seed=0,detail=1,axisMap=false}={}){
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
  const outward=vec(...normal).normalize(), color=new T.Color(tint)
  const pos=[],norm=[],rgb=[],uv=[],ids=[],flow=[]
  const rows=detail===2?26:detail?19:14
  const columns=detail===2?18:detail?14:10
  const satellites=detail===2?10:detail?6:3
  const samples=[]
  let n=outward.clone()
  for(let j=0;j<=rows;j++){
    const t=j/rows, origin=curve.getPointAt(t), dir=curve.getTangentAt(t)
    // Parallel transport and a gentle bias towards the surface of the skull.
    n.addScaledVector(dir,-dir.dot(n))
    if(n.lengthSq()<1e-6)n.crossVectors(dir,vec(0,1,.1))
    n.normalize()
    const b=dir.clone().cross(n).normalize()
    const twist=(t-.23)*(.28+.38*sin(seed))+.16*sin(5*t+seed)
    const axis=n.clone().applyAxisAngle(dir,twist)
    const side=b.applyAxisAngle(dir,twist)
    const thickness=max(.003,pow(max(0,sin(PI*(.052+.948*t))),.63)*(1.08-.42*t*t))
    samples.push({origin,dir,axis,side,thickness})
  }
  // Seam vertices share a normal. The UV seam is hidden on the underside.
  for(let strand=0;strand<=satellites;strand++){
    const primary=strand===0, fine=strand>Math.ceil(satellites*.54)
    const count=primary?columns:fine?3:5
    const base=pos.length/3
    const phase=2.399963*strand+seed*.824
    const theta0=primary?0:(strand%2?1:-1)*((fine?1.13:.29)+.61*(.5+.5*sin(phase)))
    const radius=primary?1:fine?.021+.013*cos(phase):.18+.059*sin(phase)
    for(let j=0;j<=rows;j++){
      const t=j/rows,{origin,dir,axis,side,thickness:k}=samples[j]
      const theta=theta0+.16*sin(5*t+phase)+.23*t*sin(phase*3)
      const free=smoothstep(t,.34,1)
      const gap=(fine?.14:.053)*sin(PI*t)*sin(t*3+phase)
      const distance=primary?0:((fine?1.02:.858)+gap)*k+free*(.079+.092*sin(phase*7))
      const middle=origin.clone().addScaledVector(axis,depth*distance*cos(theta))
        .addScaledVector(side,width*distance*sin(theta))
      if(!primary){
        middle.addScaledVector(dir,width*free*(.02+.26*cos(phase*2)))
        middle.addScaledVector(axis,depth*free*(.09+.18*sin(phase*3)))
      }
      const root=.49+.51*smoothstep(t,0,.37)
      const tone=root*(primary?1:fine?1.34+.42*sin(phase):1+.37*cos(phase))
      for(let i=0;i<=count;i++){
        const f=i/count,a=(f-.5)*TAU
        const wave=primary?1+.047*cos(a*5+2.7*t+seed)+.022*cos(a*8-t*3):1
        const lobe=radius*k*wave
        const p=middle.clone().addScaledVector(axis,depth*lobe*cos(a)).addScaledVector(side,width*lobe*sin(a))
        const v=axis.clone().multiplyScalar(cos(a)/depth).addScaledVector(side,sin(a)/width).normalize()
        if(!primary){
          v.multiplyScalar(fine?.27:.46).addScaledVector(axis,.78*cos(theta)).addScaledVector(side,.63*sin(theta)).normalize()
        }
        // Broad rounded normals near the root, a softer termination at the tip.
        v.addScaledVector(dir,.3*smoothstep(t,.78,1)-.2*(1-smoothstep(t,0,.17))).normalize()
        const shade=tone*(.74+.26*max(0,cos(a)))*(.938+.084*sin(4*a+seed+3*t))
        pos.push(p.x,p.y,p.z)
        if(axisMap)flow.push(dir.x,dir.y,dir.z)
        norm.push(v.x,v.y,v.z)
        rgb.push(color.r*shade,color.g*shade,color.b*shade)
        uv.push((f-.5)*radius+.5+.31*sin(seed+phase),t)
        if(i<count && j<rows){
          const q=base+j*(count+1)+i, r=q+count+1
          ids.push(q,q+1,r,r,q+1,r+1)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(axisMap)geo.setAttribute('combAxis',new T.Float32BufferAttribute(flow,3))
  geo.setIndex(ids)
  geo.userData.nearStart=(columns+10)*rows*6
  return geo
}

// The runner faces -Z. Front guides are authored in portrait coordinates
// (positive X is screen right), back guides in the running camera's space.
export function winterHair(head,material){
  const locks=[]
  const cap=new T.SphereGeometry(1,32,20).scale(.351,.278,.300).translate(0,.039,.079)
  const count=cap.attributes.position.count
  const fill=new T.Color(0x401a12)
  const shades=new Float32Array(count*3)
  for(let i=0;i<count;i++)fill.toArray(shades,i*3)
  cap.setAttribute('color',new T.BufferAttribute(shades,3))
  cap.setAttribute('combAxis',new T.Float32BufferAttribute(new Float32Array(count*3),3))
  locks.push(cap)
  const add=(points,w,d,tint,normal,detail=1)=>{
    locks.push(groomLock(points,w,d,{normal,tint,detail,seed:locks.length*2.381,axisMap:true}))
  }
  const front=(points,w,d,c,detail=2)=>{
    const x=points[1][0]
    add(points.map(([a,b,r])=>[-a,b,-r]),w,d,c,[-2*x,0,-1],detail)
  }
  const deep=0x381816,chestnut=0x512318,copper=0x682f19,maple=0x411b11
  // The nape folds under the ears. Overlapping guides fan out from an
  // off-centre part and turn up at different lengths over the scarf.
  for(let i=-6;i<=6;i++){
    const a=i*.243+.052*sin(5*i+2), h=.032*cos(i*2.1)+.012*sin(i*3.1)
    const s=i>0?1:-1
    const at=(d,y,r)=>[r*sin(a+d),y,.042+r*cos(a+d)]
    const n=[sin(a),0,cos(a)]
    const flow=.14*sin(i*.88+.66)-.124
    add([at(-flow,.138,.294),at(-.04,.062,.328),at(.16*flow,-.028,.324),
      at(flow,-.124+h*.47,.332),at(flow*1.35+s*.092,-.198+h+.029*max(0,Math.abs(i)-4),.332+.028*cos(i))],
      .086+.013*sin(2.26*i),.058,[deep,maple,chestnut][(i+6)%3],n,0)
    if(i===6)continue
    const wave=.258+.108*cos(i*1.44)
    add([at(.27,.115,.311),at(.18,.044,.351),at(.09,-.017+h*.33,.373),
      at(-wave*.38,-.085+h,.386),at(-wave*.87,-.123+h*.92,.404),at(-wave,-.100+h*1.13,.418)],
      .059+.012*sin(3.83*i),.049+.008*sin(i*1.3),i%3?chestnut:copper,n)
  }
  for(const s of [-1,1]){
    const n=[s,0,-.18]
    add([[s*.278,.143,-.126],[s*.322,.055,-.102],[s*.321,.005,-.031],
      [s*.327,-.035,.035],[s*.346,-.057,.069]],.063,.052,deep,n)
    add([[s*.266,.141,-.19],[s*.293,.018,-.158],[s*.282,-.045,-.146],
      [s*.278,-.088,-.156],[s*.259,-.105,-.18]],.064,.049,maple,[s*.88,0,-.5])
    const lift=s*.012
    front([[s*.124,.197,.229],[s*.203,.156,.256],[s*.263,.086,.216],
      [s*.325,.028+lift,.172],[s*.369,.058+lift,.139]],.059,.047,chestnut,1)
    front([[s*.094,.195,.248],[s*.192,.184,.298],[s*.254,.128,.267],
      [s*.315,.082+lift,.228],[s*.363,.105+lift,.172]],.042,.044,copper,1)
    front([[s*.265,.119,.232],[s*.281,.052,.203],[s*.282,-.016,.179],
      [s*.261,-.076,.181]],.031,.028,chestnut,1)
  }
  // An asymmetric fringe with a deep part, two underlayers and loose
  // wind-lifted ends. The final wisps clear the brim instead of piercing it.
  front([[.134,.19,.243],[.062,.179,.316],[-.046,.165,.327],[-.123,.161,.322],
    [-.215,.17,.303],[-.266,.196,.27]],.053,.052,deep)
  front([[.111,.182,.282],[.048,.177,.332],[.018,.132,.345],[-.006,.107,.342],
    [-.045,.102,.337]],.034,.042,chestnut)
  front([[.106,.215,.262],[.157,.195,.331],[.207,.158,.3],[.258,.135,.282],
    [.306,.154,.258]],.05,.049,maple)
  front([[.108,.202,.308],[.017,.181,.365],[-.101,.181,.371],[-.189,.195,.352],
    [-.236,.214,.329]],.05,.045,chestnut)
  front([[.093,.204,.33],[.044,.169,.383],[-.03,.168,.397],[-.094,.199,.403],
    [-.135,.24,.397]],.031,.033,copper)
  front([[.065,.205,.285],[.034,.169,.341],[.007,.132,.37],[-.034,.112,.355],
    [-.063,.115,.35]],.014,.012,maple,1)
  front([[-.06,.186,.31],[-.154,.159,.319],[-.21,.154,.302],[-.25,.182,.276],
    [-.263,.199,.269]],.024,.025,chestnut,1)
  front([[.064,.153,.351],[.097,.177,.383],[.111,.217,.396],[.107,.249,.41],
    [.082,.277,.418]],.032,.028,maple)
  front([[.078,.174,.356],[.103,.195,.372],[.145,.184,.359],[.216,.201,.341]],
    .025,.023,copper,1)

  const g=mergeGeometries(locks)
  // Keep the main locks and their two largest overlapping sections in
  // the first draw range. The full set of fine hairs is visible close up.
  const sorted=g.index.array.slice()
  let cursor=0
  for(const near of [false,true]){
    let start=0
    for(const part of locks){
      const size=part.index.count, split=part.userData.nearStart??size
      const first=near?split:0,last=near?size:split
      sorted.set(g.index.array.subarray(start+first,start+last),cursor)
      cursor+=last-first
      start+=size
    }
    if(!near)g.userData.runningCount=cursor
  }
  g.index.array.set(sorted)
  for(const part of locks)part.dispose()
  const {position,uv}=g.attributes
  const id=new Uint8Array(position.count).fill(13)
  id.fill(2,0,count)
  g.setAttribute('surface',new T.BufferAttribute(id,1))
  // Relative morphs work in both the beauty and shadow passes. Roots never
  // move. Flexibility builds through the curl, not uniformly along the head.
  const up=[],swing=[],drag=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),t=i<count?0:uv.getY(i)
    const k=t*t*(.56+.52*smoothstep(z,-.22,.3))
    const side=sin(9*x+2*z)
    up.push(.008*x*k,.034*k*(1+.26*side),.019*z*k)
    swing.push(.039*k,.017*side*k,-.018*x*k)
    drag.push(.016*side*k,k*(.014+.042*z),.036*k)
  }
  g.morphTargetsRelative=true
  g.morphAttributes.position=[up,swing,drag].map(data=>new T.Float32BufferAttribute(data,3))
  const silk=material.clone()
  silk.defines={...silk.defines,CURLS:1}
  const mesh=new T.Mesh(g,silk)
  mesh.name='Chestnut curls'
  head.add(mesh)
  const weights=mesh.morphTargetInfluences
  return (time,step,run,lean,wind,jump,rise,land,wave,turn,racing)=>{
    g.setDrawRange(0,racing?g.userData.runningCount:g.index.count)
    weights[0]=.091*sin(4*time)+.76*run*cos(step*2-1.85)-.62*land-.49*rise+.28*wave
    weights[1]=.089*sin(3.3*time)+.35*run*sin(step-.69)-.52*lean-.69*wind+.35*wave+.66*turn
    weights[2]=.44*run+.19*run*sin(2*step-.61)+.35*jump+.46*land+.33*turn
  }
}
