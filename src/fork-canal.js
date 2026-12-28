import * as T from 'three'
import {roadX,roadWidth} from './split.js'

const {PI,sin,cos,hypot}=Math
const teal=0x05899e,brass=0xff952f,gold=0xffcf2f,red=0xf52041,ink=0x182b54
const blue=0x32669c,mint=0x51fff3,ice=0xf1ffff,warm=0xffdb91
// Negative finish codes select enamel and brass in the shared street shader.
const enamel=-1,alloy=-2
const edge=s=>roadX(s)+roadWidth(s)
const vertical=new T.Vector3(0,1,0)
const drum=new T.CylinderGeometry(1,1,1,32)
const stud=new T.CylinderGeometry(1,1,1,12)
const ring=new T.TorusGeometry(1,.089,10,40)
const orb=new T.SphereGeometry(1,24,16)
const bead=new T.SphereGeometry(1,12,8)
const taper=new T.CylinderGeometry(.54,1,1,22)
const sides=[-1,1]

// Each service occupies its own strip measured perpendicular to the kerb.
// A fixed offset along X would lose almost half its clearance on the bend.
function beside(s,k,y=0){
  const slope=(edge(s+.01)-edge(s-.01))*50
  const dx=k/hypot(1,slope)
  return new T.Vector3(edge(s)+dx,y,-s+dx*slope)
}
function run(start,end,k,y){
  const points=[]
  for(let i=0;i<=52;i++)points.push(beside(start+(end-start)*i/52,k,y))
  return new T.CatmullRomCurve3(points)
}

// A pair of quarter bends, each wider than the pipe radius, returns the
// pipe to its flanged foot. The upper pipe wraps around both lower elbows.
function duct(line,bend){
  const points=[],length=line.getLength()
  const elbow=(reverse,i)=>{
    const a=PI*i/24,u=bend*(1-cos(a))/length
    const p=line.getPointAt(reverse?1-u:u)
    p.y-=bend*(1-sin(a))
    return p
  }
  points.push(line.getPointAt(0).setY(.28))
  for(let i=0;i<=12;i++)points.push(elbow(false,i))
  for(let i=1;i<40;i++)points.push(line.getPointAt((bend+(length-2*bend)*i/40)/length))
  for(let i=12;i>=0;i--)points.push(elbow(true,i))
  points.push(line.getPointAt(1).setY(.28))
  // Use curve parameter samples so short elbows keep their tessellation.
  const path=new T.CatmullRomCurve3(points)
  path.getPointAt=path.getPoint
  path.getTangentAt=path.getTangent
  return path
}

export function canal(kit){
  const b=new kit.Block()
  const cylinder=(c,x,y,z,r,h,lit=0,q=0)=>b.part(r<.19?stud:drum,c,x,y,z,r,h,r,q,lit)
  const tube=(path,r,color,finish,steps,slices)=>{
    b.part(new T.TubeGeometry(path,steps,r,slices),color,0,0,0,1,1,1,0,finish)
  }
  const cap=(profile,segments)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments)
  const socket=cap([[.18,.282],[.18,.338],[.169,.355],[.114,.367],[.098,.486],[.083,.492]],16)
  const knob=cap([[.073,-.111],[.109,-.085],[.121,-.037],[.121,.048],[.103,.086],[.071,.106],[0,.112]],16)

  // Continuous handrail with turned brass joints. The lanterns are mounted
  // on the posts themselves, well inside the clearance of the main pipe.
  const curb=run(1.37,19.58,.51,.31)
  tube(curb,.107,ink,enamel,76,10)
  tube(run(1.37,19.58,.433,.36),.033,mint,true,76,6)
  tube(run(1.37,19.58,.51,.938),.061,blue,enamel,78,12)
  for(let i=0;i<=14;i++){
    const {x,z}=curb.getPointAt(i/14)
    b.spot(x,z,.68,.55,.298)
    b.part(socket,ink,x,0,z,1,1,1,0,enamel)
    cylinder(blue,x,.671,z,.075,.53,enamel)
    cylinder(brass,x,.476,z,.106,.057,alloy)
    b.part(knob,brass,x,.938,z,1,1,1,0,alloy)
    if(i!==0&&i!==7&&i!==12){
      b.part(bead,warm,x,1.032,z,.068,.041,.068,0,true)
      continue
    }
    cylinder(ink,x,2.038,z,.084,2.139,enamel)
    for(const y of [1.124,2.865,2.954])cylinder(brass,x,y,z,.114,.046,alloy)
    b.part(taper,ink,x,3.107,z,.366,.284,.366,PI,enamel)
    cylinder(brass,x,3.26,z,.345,.056,alloy)
    cylinder(warm,x,3.624,z,.311,.694,true)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      cylinder(ink,x+.313*sin(a),3.624,z+.313*cos(a),.024,.705)
    }
    cylinder(brass,x,3.977,z,.377,.062,alloy)
    b.part(taper,blue,x,4.116,z,.431,.296,.431,0,enamel)
    b.part(orb,ice,x,4.218,z,.385,.121,.385)
    b.part(bead,gold,x,4.386,z,.091,.119,.091,0,alloy)
    b.bulb(x-.172,3.621,z+.221,warm,3.09)
  }

  const ball=(c,x,y,z,r,h=r,d=r,finish=false)=>b.part(r>.28?orb:bead,c,x,y,z,r,h,d,0,finish)
  // The rubber duck marks the side of the junction before the road drops.
  // Leave room for the small bob in the street material's duck animation.
  const {x,z}=beside(5.42,2.54)
  b.spot(x,z,3.83,3.83,.303)
  cylinder(teal,x,.596,z,1.02,1.192,.38)
  cylinder(ink,x,.142,z,1.144,.283)
  cylinder(brass,x,1.082,z,1.166,.212,.43)
  cylinder(mint,x,1.216,z,1.158,.085,true)
  cylinder(0x20c6e8,x,1.304,z,1.064,.126,.42)
  for(let i=0;i<14;i++){
    const a=2*PI*i/14,xx=x+sin(a),zz=z+cos(a)
    ball(i%3?ice:mint,xx,1.387,zz,.206,.15+.069*sin(i*8),.212,.49)
    if(i%2===0)b.bulb(xx,1.275,zz,mint,1.007)
  }
  b.moving('duck',x,z,.37,()=>{
    b.part(orb,gold,x,1.994,z,1.01,.739,1.064,0,.24)
    ball(0xff9a0a,x-.727,1.982,z+.319,.379,.413,.59,.22)
    b.part(orb,gold,x-.163,2.816,z+.232,.768,.757,.738,0,.22)
    ball(0xff6a13,x-.416,2.643,z+.936,.53,.184,.324,.34)
    ball(0xff8421,x-.441,2.714,z+.978,.527,.116,.324,.25)
    for(const side of sides){
      const xx=x-.349+.304*side,zz=z+.843+.092*side
      ball(ink,xx,2.938,zz,.1,.152,.096)
      ball(ice,xx-.041,2.998,zz+.068,.032,.039,.037,true)
      ball(0xff7254,xx+.127*side,2.751,zz-.034,.122,.069,.061)
    }
    b.part(orb,red,x-.132,3.399,z+.2,.664,.489,.663,0,.15)
    ball(ice,x-.136,3.346,z+.218,.744,.149,.727)
    ball(ice,x+.107,3.887,z+.202,.202)
  })

  // Match every clamp to the true centre and tangent of its own run.
  // The rolled edges and rubber seals remain distinct in profile.
  const k=1.81
  const main=run(7.7,18.38,k,1.29),returnLine=run(7,19.53,k,2.21)
  tube(duct(main,.713),.49,0xeb5826,enamel,132,36)
  tube(duct(returnLine,.456),.161,teal,enamel,99,20)
  const sleeve=cap([[.48,-.193],[.527,-.193],[.554,-.177],[.574,-.137],[.574,.137],[.554,.177],[.527,.193],[.48,.193]],36)
  const brassTrim=cap([[.154,-.118],[.198,-.118],[.216,-.096],[.216,.096],[.198,.118],[.154,.118]],24)
  for(const end of [0,1]){
    for(const [path,r] of [[main,.591],[returnLine,.241]]){
      const {x,z}=path.getPointAt(end)
      cylinder(ink,x,.359,z,r,.154,enamel)
      cylinder(brass,x,.44,z,r*.956,.052,alloy)
      b.spot(x,z,3*r,3*r,.302)
    }
  }
  for(let i=0;i<6;i++){
    const t=.09+.164*i
    const p=main.getPointAt(t),axis=main.getTangentAt(t)
    const q=new T.Quaternion().setFromUnitVectors(vertical,axis)
    b.part(sleeve,ink,p.x,p.y,p.z,1,1,1,q,enamel)
    cylinder(mint,p.x,p.y,p.z,.578,.065,true,q)
    for(const side of sides){
      const lip=p.clone().addScaledVector(axis,side*.126)
      cylinder(brass,lip.x,lip.y,lip.z,.576,.035,alloy,q)
    }
    for(let j=0;j<6;j++){
      const a=j*PI/3+PI/6
      const normal=new T.Vector3(axis.z*cos(a),sin(a),-axis.x*cos(a))
      const bolt=p.clone().addScaledVector(normal,.581).addScaledVector(axis,.079)
      cylinder(gold,bolt.x,bolt.y,bolt.z,.029,.035,alloy,new T.Quaternion().setFromUnitVectors(vertical,normal))
    }
    // Saddle to the pavement and snow trapped under the retaining lip.
    b.cube(ink,p.x,.522,p.z,.39,.465,.235,new T.Quaternion().setFromAxisAngle(vertical,-Math.atan2(axis.x,-axis.z)),.23)
    cylinder(blue,p.x,.336,p.z,.31,.095,enamel)
    b.spot(p.x,p.z,1.73,1.75,.303)
    if(i%2===0)b.part(orb,ice,p.x-.19,.293,p.z+.135,.336,.118,.254)
    const c=returnLine.getPointAt(t)
    const qr=new T.Quaternion().setFromUnitVectors(vertical,returnLine.getTangentAt(t))
    b.part(brassTrim,brass,c.x,c.y,c.z,1,1,1,qr,alloy)
    cylinder(ink,c.x,c.y,c.z,.218,.048,enamel,qr)
  }

  // A red shutoff wheel and a barred outfall face the oncoming runner.
  for(const s of [10.428,17.106]){
    const valve=s<12,y=valve?3.527:3.403
    const {x,z}=beside(s,3.34)
    b.spot(x,z,2.4,2.4,.303)
    cylinder(blue,x,y*.5,z,.632,y,enamel)
    cylinder(brass,x,y-.821,z,.701,.124,alloy)
    ball(teal,x,y,z,.712,.717,.702,.37)
    const angle=valve?-.785:-1.028
    const yaw=new T.Quaternion().setFromAxisAngle(vertical,angle)
    const q=yaw.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2))
    const front=(d,u=0)=>[x+d*sin(angle)+u*cos(angle),y,z+d*cos(angle)-u*sin(angle)]
    cylinder(ink,...front(.57),.892,.533,.21,q)
    b.part(ring,brass,...front(.848),.836,.836,.836,yaw,alloy)
    if(valve){
      b.part(ring,red,...front(.986),.757,.757,.757,yaw,enamel)
      for(let i=0;i<3;i++){
        const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),i*PI/3)
        b.cube(red,...front(.987),.107,1.467,.116,yaw.clone().multiply(turn),.32)
      }
      cylinder(gold,...front(1),.213,.236,alloy,q)
    }else{
      cylinder(mint,...front(.842),.769,.024,true,q)
      for(let j=-3;j<=3;j++)b.cube(ink,...front(.91,j*.204),.095,2*Math.sqrt(.63-.0416*j*j),.096,yaw)
      b.bulb(...front(.973),mint,2.59)
    }
  }
  return b.finish()
}
