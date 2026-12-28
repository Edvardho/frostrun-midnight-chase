import * as T from 'three'

const {cos,sin,exp,sqrt,max,min,PI}=Math
const {smoothstep}=T.MathUtils
const tau=2*PI
const curve=(x,width)=>exp(-((x/width)**2))

// Heel and forefoot share a continuous last. The medial edge pulls in farther
// under the arch, and the toe box bends slightly toward the big toe.
export function winterShoe(c,side,{snow,ruby,scarlet,wine}){
  const n=32
  const centre=z=>-.013*side*smoothstep(-z,.141,.29)
  const width=(z,d)=>{
    const u=(z+.073)/.223
    const waist=(side*d<0?.255:.117)*curve(z+.049,.055)
    return .124*sqrt(max(0,(1-u*u)*(1+.82*u*u)))*(1-waist-.05*smoothstep(z,-.01,.082))
  }
  const roll=z=>.024*smoothstep(-z,.234,.299)+.017*smoothstep(z,.098,.15)+.006*curve(z+.049,.036)
  // Loft successive rings, welding normals across the seam. A separate cap
  // keeps the bottoms of the rubber lugs planar and their shoulders soft.
  function loft(color,rings,cap=0,wrap=true){
    const points=[],indices=[],count=rings[0].length
    for(const ring of rings){
      const offset=points.length/3
      for(let j=0;j<count;j++){
        points.push(...ring[j])
        if(offset&&(wrap||j<count-1)){
          const a=offset+j,b=offset+(j+1)%count
          indices.push(a-count,b-count,a,a,b-count,b)
        }
      }
    }
    if(cap){
      const edge=cap>0?rings[rings.length-1]:rings[0]
      const base=points.length/3
      const center=[0,0,0]
      for(const p of edge){
        points.push(...p)
        for(let i=0;i<3;i++)center[i]+=p[i]/count
      }
      points.push(...center)
      for(let j=0;j<count;j++){
        const a=base+j,b=base+(j+1)%count
        indices.push(base+count,cap>0?a:b,cap>0?b:a)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    c.add(g,color,0,0,0)
  }
  function shell(color,profile,cap){
    const rings=profile.map(([scale,h,rise=0])=>Array.from({length:n},(_,i)=>{
      const a=i*tau/n, z=.223*cos(a)-.073
      const d=sin(a)>0?1:-1
      const x=centre(z)+d*width(z,d)
      const vamp=smoothstep(z,-.235,-.004)
      const y=h+roll(z)*max(0,min(1,(-h-.02)*8))+rise*vamp
      return [x*scale,y,(z+.073)*scale-.073]
    }))
    loft(color,rings,cap)
  }
  shell(0x65323c,[[.68,-.156],[.88,-.156],[.946,-.15],[.975,-.136],[.97,-.125]],-1)
  shell(snow,[[.93,-.137],[.978,-.134],[1,-.12],[1,-.1],[.98,-.085],[.942,-.079],[.88,-.078]])
  shell(ruby,[[.91,-.098],[.953,-.069],[.954,-.052,.014],[.939,-.033,.035],
    [.897,-.017,.053],[.79,-.005,.071],[.59,.01,.081],[.31,.026,.072]],1)

  // Padded ankle, fleece trim, tongue and bowed laces.
  c.lathe(wine,0,0,.005,[[.101,.002],[.119,.006],[.123,.013],[.122,.027],[.113,.047]],1.095,24)
  c.surface=3
  c.lathe(snow,0,0,.003,[[.113,.027],[.124,.037],[.125,.055],[.119,.075],[.103,.084],[.087,.078]],1.09,24)
  c.surface=5
  c.ball(wine,0,.043,-.129,.08,.033,.115,-.38,0,0,10)
  function cord(color,points,radius){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    c.add(new T.TubeGeometry(curve,8,radius,6,false),color,0,0,0)
  }
  for(let i=0;i<3;i++){
    const z=-.119-i*.04,y=.082-i*.018,delta=i%2?.009:-.009
    cord(snow,[[-.073,y-.08,z-delta],[-.063,y-.019,z],[0,y,z],[.063,y-.019,z],[.073,y-.08,z+delta]],.011)
  }
  // Reflective heel stripe and a soft loop above it.
  const stripe=[[.94,-.06],[.977,-.057],[.984,-.047],[.978,-.035],[.942,-.032]]
  loft(snow,stripe.map(([scale,h])=>Array.from({length:25},(_,i)=>{
    const angle=(i-12)*tau/n
    const z=.223*cos(angle)-.073,d=i>12?1:-1
    const tip=smoothstep(Math.abs(angle),1.52,2.4)
    const radius=scale-.082*tip**4
    return [width(z,d)*d*radius+centre(z),h+.032*tip,(z+.073)*radius-.073]
  })),0,false)
  c.ball(scarlet,0,.054,.132,.034,.064,.017,.03,0,0,12)
  c.ball(0xffcf38,0,.066,.147,.027,.012,.005,0,0,0,10)

  // Each pair of lugs follows the changing width and toe spring. Keep the
  // existing -0.174 contact height so the planted foot still meets the road.
  const lug=[[.12,.03],[.77,0],[.96,.14],[1,.77],[.88,.97],[.19,1],[0,.85],[0,.19]]
  for(const d of [-1,1]){
    for(const [z,len,tilt] of [[.111,.036,-.018],[.064,.035,-.02],[.019,.034,-.023],
        [-.117,.046,.019],[-.174,.048,.024],[-.231,.043,.019]]){
      const shape=lug.map(([u,v])=>{
        const at=z-len*v+tilt*u
        const reach=width(at,d)*.852
        return [centre(at)+d*(.008+u*(reach-.008)),at]
      })
      if(d<0)shape.reverse()
      const rings=[[.84,-.174],[.978,-.17],[1,-.163],[.996,-.137]].map(([k,y])=>shape.map(([x,at])=>{
        const zz=at*k+(z-len*.5)*(1-k)
        return [x*k+d*.048*(1-k),y+roll(zz),zz]
      }))
      loft(z>0?0xc97142:0xad5940,rings,-1)
    }
  }
  c.lathe(ruby,0,0,-.066,[[0,-.169],[.035,-.169],[.041,-.163],[.043,-.139]],1,20)
  const stamp=new T.Shape()
  for(let i=0;i<10;i++){
    const r=i%2?.016:.031,a=i*PI/5
    stamp[i?'lineTo':'moveTo'](-sin(a)*r,cos(a)*r)
  }
  c.add(new T.ShapeGeometry(stamp),0xffcf38,0,-.17,-.066,PI/2)
}
