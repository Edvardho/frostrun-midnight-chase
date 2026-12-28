import * as T from 'three'
import {roadX,roadWidth} from './split.js'

const {PI,sin,cos}=Math
const edge=s=>-roadX(s)-roadWidth(s)
const snow=0xf5faff,cream=0xffefb4,gold=0xffb620,red=0xe91948,navy=0x202357
const teal=0x00c5a5,blue=0x369dec,violet=0x9438c1
const sides=[-1,1]
const paint=[
  [0x8c2256,0xe42871,0xff9a77,0x63e5ff],
  [0x203c82,0x0981bf,0x69f3ff,0xffaf73],
  [0x51176c,0xa633ad,0xff8fc7,0x8bd1ff],
  [0x185581,0x0faea9,0x5cf1dd,0xffbc81]
]
const face=new T.PlaneGeometry()
const bead=new T.SphereGeometry(1,9,6)
const tote=new T.CylinderGeometry(.667,.725,1,4).rotateY(PI/4)
const handle=new T.TorusGeometry(1,.123,10,32,PI)
const star=new T.BufferGeometry()
{
  const v=[0,0,.331,0,0,-.331],f=[]
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=i%2?.466:1,j=i+2,k=(i+1)%10+2
    v.push(sin(a)*r,cos(a)*r,0)
    f.push(0,k,j,1,j,k)
  }
  star.setIndex(f)
  star.setAttribute('position',new T.Float32BufferAttribute(v,3))
  star.computeVertexNormals()
}

// Facades turn a right angle at each step. Local +u points along the shop
// window and +v points out toward the approaching player or the side road.
function frontage(b,x,z,a){
  const at=(u,y,v)=>[x+cos(a)*u+sin(a)*v,y,z+cos(a)*v-sin(a)*u]
  const angle=(pitch=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,a,roll,'YXZ'))
  const rect=(c,u,y,v,w,h,d,lit=0,pitch=0)=>b.cube(c,...at(u,y,v),w,h,d,angle(pitch),lit)
  const pane=(c,u,y,v,w,h,lit,roll)=>b.part(face,c,...at(u,y,v),w,h,1,angle(0,roll),lit)
  const light=(u,y,v,c,r)=>b.bulb(...at(u,y,v),c,r)
  const jewel=(u,y,v,r)=>{
    b.part(star,gold,...at(u,y,v),r,r,r,angle(),true)
    light(u,y,v+r*.33,gold,r*3.2)
  }
  return {at,angle,rect,pane,light,jewel}
}

// The Cyrillic letters are solid strokes on the face of a projecting bag.
// They remain legible as the camera passes from one side of the sign to the other.
function sign(b,x,z,y,yaw){
  const {at,angle,rect,light}=frontage(b,x,z,yaw)
  b.part(tote,red,...at(0,y,0),2.627,2.035,.614,angle(),.57)
  rect(gold,0,y+.975,0,2.528,.116,.671,.56)
  rect(gold,0,y-.97,0,2.731,.086,.695,.67)
  b.part(handle,cream,...at(0,y+.976,.103),.602,.744,.516,angle(),.8)
  for(const s of sides)b.part(bead,gold,...at(s*.605,y+.721,.316),.088,.091,.063,angle(),.82)
  const stroke=(u,h,w,t)=>rect(cream,u,y+h,.351,w,t,.114,true)
  stroke(-.547,.39,.831,.215)
  stroke(-.547,-.145,.221,.855)
  stroke(.165,.049,.203,.888)
  stroke(.764,.049,.203,.888)
  stroke(.52,-.493,.913,.205)
  stroke(.88,-.686,.193,.193)
  light(-.494,.382+y,.441,0xff9c28,.917)
  light(.851,y-.538,.441,0xff9c28,.888)
}

function display(b,x,z,yaw,w,i,h,front){
  const {at,angle,rect,pane,light,jewel}=frontage(b,x,z,yaw)
  const [trim,colour,glass,upper]=paint[i]
  const width=w-.433,mid=(h+3.474)/2
  rect(trim,0,1.769,.037,width,2.946,.122,.38)
  pane(glass,0,1.735,.111,width-.214,2.539,.82)
  pane(upper,0,mid,.037,width,h-4.18,.79)
  for(const s of sides){
    const u=s*(width*.5-.118)
    rect(colour,u,h/2,.137,.261,h,.245,.47)
    rect(gold,u,h/2,.275,.068,h-.187,.046,.74)
    rect(trim,s*width*.16,mid,.107,.099,h-4.16,.121,.27)
    pane(cream,s*width*.307,1.844,.133,.16,2.087,.57,-.269)
    pane(cream,s*width*.306+.188,1.811,.139,.058,2.086,.57,-.269)
    pane(snow,s*width*.298,mid,.061,.118,h-4.515,.57,-.24)
    light(s*width*.272,1.751,.287,glass,1.655)
  }
  rect(colour,0,.389,.24,width,.398,.533,.49)
  rect(cream,0,.581,.246,width,.063,.527,true)
  rect(trim,0,3.542,.174,width,.501,.419,.43)
  rect(upper,0,3.763,.403,width,.052,.04,true)
  const stripes=front?13:9
  for(let j=0;j<stripes;j++){
    const u=(j-(stripes-1)/2)*width/stripes
    rect(j%2?cream:colour,u,3.204,.362,width/stripes+.002,.151,.616,.68,.363)
    // A scalloped valance hides the thin cut edge of the canopy.
    b.part(bead,j%2?cream:colour,...at(u,3.061,.638),width/stripes*.51,.135,.067,angle(),.52)
    if(j%2===0)light(u,3.052,.684,cream,.824)
    const y=h-.493-.432*sin(PI*(j+.5)/stripes)
    if(front)b.part(bead,j%2?0x0c8068:0x035a52,...at(u,y,.168),width/stripes*.837,.161,.163,angle(),.21)
    if(front||j%2)light(u,y-.055,.339,j%2?gold:0xff6757,.963)
    if(j%4===2)jewel(u,y-.365,.234,.278)
  }

  // Wrapped presents inside the glass cases, with ribbon across each face.
  for(let j=-1;j<=1;j++){
    const u=j*(width-.365)*.296,r=(j===0?.735:.514)*(front?1.26:w<3?.769:1)
    const c=[red,teal,violet,blue][(i+j+1)%4]
    rect(c,u,.621+r*.5,.319,r,r,.321,.44)
    rect(gold,u,.64+r*.492,.485,r+.022,.096,.014,.47)
    rect(c,u,.622+r*.944,.319,r*1.082,.182,.363,.52)
    rect(gold,u,.629+r*.5,.504,.136,r*1.119,.043,.66)
    for(const s of sides)b.part(bead,gold,...at(u+s*.134,.698+r,.372),.176,.085,.097,angle(0,s*.394),.5)
    jewel(u,2.316+(j?-.193:.147),.206,j?.198:.287)
  }
}

export function shops(kit){
  const b=new kit.Block()
  // The outside edge recedes monotonically. Referencing the farthest point
  // of each building also clears its rear corners on the sharpest part.
  const ends=[4.642,9.343,14.555,19.982]
  const right=ends.map(s=>edge(s)-1.351)
  for(let i=0;i<4;i++){
    const start=i?ends[i-1]+.288:1.858
    const end=ends[i]-.164,d=end-start
    const w=i<2?right[i]-right[i+1]+.226:6.693
    const x=right[i]-w*.5,z=-(start+end)/2,h=[6.755,7.236,6.176,7.805][i]
    const [trim,colour]=paint[i]
    b.cube(trim,x,h/2,z,w,h,d,0,.38)
    b.cube(colour,x,h+.037,z,w+.241,.392,d+.244,0,.46)
    b.cube(gold,x,h+.173,z,w+.33,.076,d+.294,0,.68)
    b.cube(snow,x,h+.306,z,w+.294,.212,d+.316)
    b.cube(trim,x,h+.573,z,w*.716,.351,d*.653,0,.32)
    b.cube(snow,x,h+.801,z,w*.745,.147,d*.676)
    if(i<3)display(b,x,-start,0,w,i,h,true)
    display(b,right[i],z,PI/2,d,i,h,false)
    if(i===0){
      const bagX=edge(3.017)-2.177
      b.cube(navy,(bagX+right[i])/2,4.154,-2.246,bagX-right[i]+.294,.188,.146,0,.45)
      b.cube(gold,(bagX+right[i])/2,5.291,-2.23,bagX-right[i]+.295,.118,.145,0,.66)
      sign(b,bagX,-2.136,4.584,.421)
      for(const s of sides){
        b.ball(snow,x+s*w*.452,.094,-1.493,.917,.344,.409)
        b.ball(snow,x+s*w*.366,.054,-1.431,.523,.214,.381)
      }
    }
    if(i===3)sign(b,right[i]+.296,z,5.147,PI/2)
  }
  kit.pine(b,edge(7.263)-1.09,-6.072,.764)
  kit.pine(b,edge(11.562)-.982,-10.53,.638)
  return b.finish()
}
