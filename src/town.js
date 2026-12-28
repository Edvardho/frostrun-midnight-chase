import * as T from 'three'
import {ornament} from './treasures.js'

const {PI,sin,cos}=Math, TAU=2*PI
const leftRight=[-1,1]
const snow=0xf5faff, amber=0xffb825, pearl=0xffedb5, red=0xf01b49, rose=0xff469b
const teal=0x00bec0, navy=0x172856, plum=0x802768, fir=0x008769, cocoa=0x9e453b
const colours=[red,amber,teal,rose,0x6456ed]
const spruceZ=-10.65, treeSize=2.36, railRadius=4.47
const rinkX=-8.26, wheelX=8.09, parkZ=-5.35, plazaY=.298
const turn=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const disk=new T.CylinderGeometry(1,1,1,32)
const barrel=new T.CylinderGeometry(1,1,1,12)
const bead=new T.SphereGeometry(1,6,4)
const dot=new T.SphereGeometry(1,5,3)
const roof=new T.ConeGeometry(1,1,12)
const loop=new T.TorusGeometry(1,.052,6,64).rotateX(PI/2)

function surface(draw){
  const vertices=[],faces=[]
  draw(vertices,faces)
  const g=new T.BufferGeometry()
  g.setIndex(faces)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.computeVertexNormals()
  return g
}
const starMesh=surface((v,f)=>{
  v.push(0,0,.32,0,0,-.32)
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=i%2?.464:1,p=i+2,q=(i+1)%10+2
    v.push(sin(a)*r,cos(a)*r,0)
    f.push(0,q,p,1,p,q)
  }
})
const gable=surface((v,f)=>{
  v.push(-1,0,0,1,0,0,0,1,0)
  f.push(0,1,2)
})
const ring=surface((v,f)=>{
  for(let i=0;i<=96;i++){
    const a=i*TAU/96
    for(const r of [.989,1.011])v.push(r*sin(a),0,r*cos(a))
    const j=i*2
    if(i)f.push(j-2,j-1,j,j,j-1,j+1)
  }
})

function star(b,x,y,z,r,tilt=0,glow=0,c=amber){
  b.part(starMesh,c,x,y,z,r,r,r,tilt,true)
  if(glow)b.bulb(x,y,z+.32*r,c,glow)
}

function gift(b,x,y,z,r,c){
  if(y===plazaY)b.spot(x,z,1.87*r,1.66*r,y+.011)
  b.cube(c,x,y+r*.48,z,r,r*.96,r,0,.25)
  b.cube(c,x,y+r*.91,z,r*1.058,r*.233,r*1.058,0,.42)
  for(const s of leftRight){
    b.cube(amber,x,y+r*.516,z,(s<0?.195:1.074)*r,r*1.038,(s>0?.195:1.074)*r,0,.59)
    b.part(bead,amber,x+s*r*.186,y+r*1.137,z,r*.218,r*.117,r*.125,s*.445,.5)
  }
}

function lamppost(b,x,z){
  b.tube(navy,x,.615,z,.243,.698)
  b.tube(navy,x,2.284,z,.094,2.887)
  for(const h of [.938,3.55,3.692])b.part(barrel,amber,x,h,z,.192,.086,.192,0,.49)
  b.part(barrel,navy,x,3.736,z,.364,.105,.364)
  b.ball(0xffcb55,x,4.163,z,.315,.528,.315,true)
  for(let i=0;i<4;i++){
    const a=i*PI/2+.786,u=x+.294*sin(a),v=z+.294*cos(a)
    b.rod(navy,[u,3.75,v],[u,4.598,v],.027)
  }
  b.part(roof,navy,x,4.763,z,.523,.421,.523)
  b.part(roof,snow,x,4.867,z,.507,.439,.507)
  b.ball(amber,x,5.073,z,.094,.151,.094,.63)
  b.bulb(x,4.176,z+.342,0xffa335,3.798)
  b.bulb(x,4.19,z-.36,amber,1.69)
}

// The little houses enclose the rear of the diorama but leave the sky
// above their rooftops open for the final reward.
function village(b,s){
  for(let i=0;i<3;i++){
    const x=(6.586+i*3.936)*s,z=-13.975+.22*i
    const h=(s<0?[6.527,3.86,5.059]:[4.782,5.661,3.94])[i]
    const c=(s<0?[0x3c62aa,0xe86963,0x168e95]:[0xbe3d6c,0x7d58bc,0xdb7138])[i]
    const front=z+1.512
    b.cube(c,x,h/2,z,3.917,h,3,0,.28)
    b.part(gable,c,x,h,front,1.969,1.828,1,0,.28)
    for(const k of leftRight){
      const a=-k*.746
      b.cube(navy,x+k*.998,h+.949,z+.138,2.941,.283,3.449,a,.29)
      b.cube(snow,x+k*1.048,h+1.096,z+.138,2.978,.212,3.434,a)
      b.cube(amber,x+k*.998,h+.938,front+.375,2.971,.083,.086,a,true)
      for(let j=0;j<4;j++)b.bulb(x+k*(.421+j*.428),h+1.752-j*.394,front+.435,amber,.739)
      const xx=x+k*.908
      for(let j=0;j<2;j++){
        const yy=1.388+(h-2.517)*j
        b.cube(navy,xx,yy,front,.968,1.246,.132)
        b.cube((j+i)%2?0xffab3d:pearl,xx,yy,front+.084,.837,1.057,.069,0,true)
        b.cube(cocoa,xx,yy,front+.144,.075,1.084,.055)
        b.cube(cocoa,xx,yy+.096,front+.149,.841,.069,.061)
        b.ball(snow,xx,yy-.606,front+.153,.605,.137,.188)
        b.bulb(xx,yy,front+.192,0xff9337,1.734)
      }
    }
    b.cube(navy,x,1.021,front+.056,.785,1.597,.133)
    b.cube(i===1?red:fir,x,1.027,front+.137,.63,1.48,.078,0,.39)
    b.cube(pearl,x,1.402,front+.19,.373,.395,.042,0,true)
    b.ball(amber,x+.184,.949,front+.214,.062,.062,.072,.63)
    b.cube(cocoa,x,1.962,front+.262,1.07,.129,.677,.0,.47)
    b.ball(snow,x,2.073,front+.32,.655,.14,.399)
    b.cube(navy,x+s*1.288,h+1.307,z-.195,.559,1.624,.568)
    b.cube(c,x+s*1.288,h+2.113,z-.195,.69,.381,.685)
    b.ball(snow,x+s*1.288,h+2.29,z-.195,.493,.148,.513)
    if(h>5.34){
      b.cube(navy,x,h*.49,front+.076,3.911,.142,.191)
      b.cube(snow,x,h*.49+.094,front+.091,3.935,.078,.204)
    }
    for(const k of leftRight)b.ball(snow,x+k*1.508,.318,front+.163,.883,.382,.575)
    if(i===0&&s<0){
      const y=h+.458,q=turn(PI/2)
      b.part(disk,amber,x,y,front+.077,.893,.194,.893,q,.68)
      b.part(disk,0xffe6a2,x,y,front+.187,.773,.07,.773,q,true)
      for(let k=0;k<12;k++){
        const a=k*PI/6
        b.cube(navy,x+.651*sin(a),y+.651*cos(a),front+.239,.051,.157,.052,-a)
      }
      b.rod(navy,[x,y,front+.26],[x-.091,y+.562,front+.26],.039)
      b.rod(navy,[x,y,front+.26],[x-.223,y+.358,front+.26],.051)
      b.ball(red,x,y,front+.287,.091)
    }else star(b,x,h+.566,front+.08,.496,.04*s,1.5)
  }
}

function square(b,pine){
  // The uninterrupted central road renders above this snow in the race.
  // The same mesh also supplies the ground in the standalone view.
  b.cube(0xedf6ff,0,-.161,0,36,.242,32)
  b.cube(snow,0,.108,-10.925,8.874,.38,10.132)
  b.cube(snow,0,.052,-5.569,8.875,.198,.838,turn(.434))
  for(const s of leftRight){
    b.cube(snow,s*11.195,.085,0,13.55,.427,32)
    b.cube(0xb8cffd,s*4.532,.119,5.422,.224,.255,21.142)
    b.cube(snow,s*4.514,.269,5.422,.221,.106,21.142)
    for(let i=0;i<12;i++){
      const z=15.066-i*1.761
      b.ball(snow,s*4.964,.237,z,.546,.218+.097*sin(i*4+s),.929)
    }
    for(let j=0;j<8;j++){
      const z=-10.5+j*3.37
      b.ball(snow,s*(13.424+.527*sin(j*4)),.112,z,2.031,.733+.298*cos(j*2.7),2.29)
    }
    b.ball(snow,s*2.813,.104,-14.98,3.816,.939,1.017)
    pine(b,s*4.963,-14.351,1.002,false)
    village(b,s)
    lamppost(b,4.952*s,2.86)
    lamppost(b,5.63*s,11.58)
    pine(b,7.383*s,6.11,1.267,false)
    pine(b,6.385*s,13.64,.918,false)
    pine(b,11.989*s,.471,1.662,false)
    pine(b,13.403*s,-7.276,1.21,false)
    pine(b,9.928*s,7.91,1.752,false)
  }
}

// The tree and its dressing are separate batches. Lighting it up leaves
// the exact same snow-covered branches in place.
function holiday(b){
  const scale=treeSize
  for(let i=0;i<5;i++){
    const radius=[1.29,1.15,.975,.765,.504][i]*scale
    const count=9-i,top=(.595+.715*i)*scale
    const start=i*1.874+Math.abs(spruceZ)
    let previous
    for(let j=0;j<=count*6;j++){
      const a=start+TAU*j/(count*6),arc=sin(PI*(j%6)/6)
      const r=radius*(1.021-.093*arc)
      const x=r*sin(a),y=top+.325-.462*arc,z=spruceZ+r*cos(a)
      const point=[x,y,z]
      if(previous)b.rod(amber,previous,point,.024)
      previous=point
      if(j===count*6)continue
      const tint=[pearl,amber,0xff7965,0x75fff9][(j+i)%4]
      b.part(dot,tint,x,y,z,.075,.103,.075,0,true)
      b.bulb(x,y,z+.062,tint,j%2?.876:1.199)
      if(j%6)continue
      const size=i<3?.323:.24
      const col=colours[(i+j/6)%5]
      b.part(barrel,amber,x,y-.137,z,.075,.236,.075,0,.65)
      b.ball(col,x,y-.429,z,size,size*1.096,size,.47)
      b.ball(pearl,x-.317*size,y-.429+.418*size,z+.828*size,.124*size,.16*size,.06*size,true)
    }
  }
  star(b,0,11.585,spruceZ,1.016,-.075,4.67)
  star(b,0,11.585,spruceZ+.232,.601,-.075,0,pearl)
}

function presents(b){
  for(const s of leftRight){
    gift(b,s*2.537,plazaY,-8.849,.753,s<0?teal:red)
    gift(b,s*1.474,plazaY,-7.851,.967,s<0?red:plum)
    gift(b,s*.555,plazaY,-7.473,.534,amber)
    gift(b,s*5.746,.309,5.343,.817,s<0?teal:red)
    gift(b,s*6.511,.312,4.823,.577,s<0?red:plum)
    // Gold and ice-blue pennant lights along the side walks.
    let prev
    for(let j=0;j<=16;j++){
      const t=j/16,x=s*(4.952+.678*t),z=2.86+t*8.72,y=4.8-1.189*sin(t*PI)
      if(prev)b.rod(navy,prev,[x,y,z],.021)
      prev=[x,y,z]
      b.bulb(x,y-.068,z,j%2?amber:0x64fcff,1.2)
      if(j%4===2)star(b,x,y-.298,z,.241,turn(0,-s*.826),.8)
    }
  }
}

function rink(b){
  const x=rinkX,z=parkZ
  b.part(disk,navy,x,.34,z,3.556,.239,4.32,0,.54)
  b.part(disk,0x48deff,x,.482,z,3.458,.062,4.232,0,.56)
  b.part(loop,snow,x,.525,z,3.476,2.091,4.216)
  for(const r of [.587,.617,.786]){
    b.part(ring,0xc0f9ff,x,.517,z,3.41*r,1,4.228*r,0,.61)
  }
  for(let i=0;i<36;i++){
    const a=i*PI/18,xx=x+sin(a)*3.519,zz=z+cos(a)*4.274
    if(i%3===0){
      b.part(barrel,i%2?teal:red,xx,.741,zz,.108,.54,.108,0,.44)
      b.ball(snow,xx,1.024,zz,.132,.115,.132)
      const next=a+PI/6
      b.rod(amber,[xx,.91,zz],[x+sin(next)*3.519,.91,z+cos(next)*4.274],.026)
    }
    b.bulb(xx,.607,zz,i%3?0x54faff:0xff9d32,1.15)
  }
}

function skater(b,i){
  const penguin=i!==1,coat=penguin?navy:snow,scarf=[red,teal,rose][i]
  b.ball(0x5076bb,0,.005,0,.427,.012,.51)
  for(const s of leftRight){
    const z=s*.093
    b.cube(0xdbfeff,s*.168,.056,z,.052,.09,.439,0,.58)
    b.ball(penguin?amber:navy,s*.168,.156,z,.153,.104,.223,.17)
    b.part(bead,coat,s*.392,.72,0,.157,.409,.153,s*1.117)
    if(!penguin)b.ball(scarf,s*.687,.555,0,.14)
  }
  b.ball(coat,0,.622,0,.414,.512,.372)
  b.ball(snow,0,.584,.113,.351,.405,.306)
  b.ball(coat,0,1.198,0,.396,.397,.376)
  for(const s of leftRight){
    b.ball(snow,.118*s,1.163,.262,.199,.218,.14)
    b.ball(navy,.132*s,1.217,.387,.05,.067,.041)
    b.ball(0xff8081,.231*s,1.129,.341,.061,.041,.046)
    if(!penguin){
      b.part(bead,snow,.178*s,1.673,0,.135,.426,.116,-s*.16)
      b.part(bead,rose,.178*s,1.673,.044,.089,.336,.085,-s*.16)
      b.ball(scarf,s*.362,1.279,0,.134,.178,.166)
    }
  }
  b.ball(penguin?amber:plum,0,1.109,.404,.119,.074,.114)
  b.ball(scarf,0,.948,0,.391,.113,.379,.26)
  b.part(bead,scarf,.322,.817,-.368,.118,.377,.115,turn(.98,.45))
  if(penguin){
    b.ball(scarf,0,1.476,-.047,.374,.219,.364)
    b.ball(snow,0,1.403,-.028,.393,.071,.392)
    b.ball(snow,.063,1.697,-.138,.117)
  }
}

// Alternating scalloped silk gores on a miniature merry-go-round.
function canopy(parity){
  return surface((v,f)=>{
    for(let i=parity;i<16;i+=2){
      const points=[[1,-.28],[1.003,0],[.774,.237],[.455,.76],[.24,1.234],[.023,1.669]]
      for(let j=0;j<=5;j++){
        const a=PI/8*(i+j/5),sag=sin(PI*j/5)
        points.forEach(([r,y],k)=>{
          v.push(sin(a)*r,y-(k===0?.178*sag:0),cos(a)*r)
          if(!j||!k)return
          const p=v.length/3-2,q=p-points.length
          f.push(q,p,p+1,q,p+1,q+1)
        })
      }
    }
  })
}
const striped=[canopy(0),canopy(1)]
function carousel(b){
  const x=wheelX,z=parkZ
  for(const [h,r,t,c] of [[.498,2.946,.43,red],[.46,2.996,.088,amber],[.727,2.892,.139,amber],
    [2.41,.626,3.473,teal],[.96,.794,.323,plum],[3.875,.849,.476,red],[4.02,3.066,.146,amber]]){
    b.part(disk,c,x,h,z,r,t,r,0,.51)
  }
  b.part(striped[0],red,x,4.355,z,3.312,1,3.312,0,.29)
  b.part(striped[1],pearl,x,4.355,z,3.312,1,3.312,0,.54)
  for(let j=0;j<32;j++){
    const a=j*PI/16,xx=x+sin(a)*3.291,zz=z+cos(a)*3.291
    b.part(bead,j%2?amber:pearl,xx,4.131,zz,.086,.103,.086,0,true)
    b.bulb(xx,4.126,zz+.05,amber,1.32)
    if(j%2)continue
    star(b,x+2.97*sin(a),.58,z+2.97*cos(a),.145,turn(0,a),0,pearl)
    b.part(barrel,amber,x+.651*sin(a),2.43,z+.651*cos(a),.038,2.824,.038,0,.77)
  }
  b.ball(amber,x,6.051,z,.173,.244,.173,.56)
  star(b,x,6.649,z,.585,-.09,2.41)
}

function ponies(b,index){
  for(let i=index;i<6;i+=2){
    const a=i*PI/3,colour=colours[i%5]
    const x=sin(a)*2.153,z=cos(a)*2.153
    const point=(u,y,v=0)=>[x+cos(a)*u+sin(a)*v,y,z-sin(a)*u+cos(a)*v]
    function shape(c,u,y,w,h,d,tilt=0){
      b.part(bead,c,...point(u,y),w,h,d,turn(0,a,tilt))
    }
    b.rod(amber,[x,.42,z],[x,4.474,z],.052)
    shape(pearl,0,1.928,.663,.346,.339)
    shape(colour,-.089,2.146,.372,.184,.364)
    shape(colour,.251,2.328,.192,.452,.276,-.424)
    shape(pearl,.455,2.345,.238,.524,.227,-.488)
    shape(pearl,.765,2.628,.362,.207,.228,-.293)
    shape(pearl,.496,2.92,.109,.182,.097,.241)
    shape(colour,-.646,1.792,.154,.437,.151,-.68)
    for(const s of leftRight){
      shape(pearl,s*.33,1.682,.141,.373,.172,s*.824)
      shape(cocoa,s*.593,1.448,.153,.134,.164)
      b.ball(navy,...point(.74,2.696,.2*s),.052)
    }
  }
}

function tracks(b){
  for(const s of leftRight){
    const r=railRadius+.371*s
    b.part(ring,navy,0,plazaY+.078,spruceZ,r,1,r,0,.48)
  }
  for(let j=0;j<56;j++){
    const a=j*PI/28
    b.cube(cocoa,railRadius*sin(a),plazaY+.018,spruceZ+railRadius*cos(a),.186,.104,1.22,turn(0,a))
  }
}

function car(b,index){
  const engine=index===0,carriage=index===1
  const side=turn(PI/2),front=turn(0,0,-PI/2)
  b.cube(navy,0,.604,0,2.073,.328,1.022,0,.23)
  b.cube(amber,0,.772,0,2.132,.086,1.111,0,.68)
  for(const s of leftRight){
    for(const x of (engine?[-.71,.075,.741]:[-.683,.683])){
      b.part(barrel,red,x,.477,s*.426,.294,.168,.294,side,.42)
      b.part(barrel,amber,x,.477,s*.529,.197,.058,.197,side,.58)
      b.part(barrel,navy,x,.477,s*.566,.094,.045,.094,side)
    }
    b.cube(pearl,0,.482,s*.591,1.531,.069,.044,0,.46)
  }
  if(index<2)b.cube(navy,-1.164,.588,-.088,.372,.099,.19,turn(0,-.268))
  if(index>0)b.cube(navy,1.164,.588,-.088,.372,.099,.19,turn(0,.268))
  if(engine){
    b.cube(0x078a70,-.579,1.446,0,.845,1.326,1.059,0,.39)
    b.cube(red,-.579,2.102,0,1.029,.146,1.29,0,.48)
    b.cube(amber,-.579,2.017,0,.976,.056,1.208,0,.54)
    for(const s of leftRight)b.cube(0xffce65,-.575,1.63,s*.53,.587,.566,.032,0,true)
    b.part(barrel,red,.447,1.153,0,.399,1.193,.399,front,.38)
    for(const x of [.006,.547,1.052])b.part(barrel,amber,x,1.153,0,.42,.085,.42,front,.63)
    b.part(barrel,navy,1.108,1.153,0,.345,.069,.345,front,.31)
    b.ball(pearl,1.154,1.201,0,.079,.218,.218,true)
    b.bulb(1.256,1.201,0,amber,1.994)
    b.part(barrel,navy,.737,1.68,0,.139,.476,.139,0,.36)
    b.part(roof,navy,.737,1.721,0,.232,.487,.232,PI,.46)
    b.part(barrel,amber,.737,1.987,0,.253,.123,.253,0,.52)
    b.ball(amber,.036,1.572,0,.144,.226,.144,.71)
  }else if(carriage){
    b.cube(0x257dcd,0,1.407,0,1.997,1.24,1.035,0,.32)
    b.cube(red,0,2.034,0,2.133,.176,1.168,0,.54)
    for(const s of leftRight)for(let j=-1;j<=1;j++){
      b.cube(amber,.626*j,1.601,s*.519,.521,.624,.026,0,.64)
      b.cube(pearl,.626*j,1.601,s*.545,.409,.51,.033,0,true)
      star(b,.626*j,1.039,s*.542,.122,0,0,amber)
    }
  }else{
    b.cube(fir,0,.975,0,2.022,.398,1.042,0,.27)
    gift(b,-.517,1.158,0,.769,red)
    gift(b,.439,1.158,0,.826,plum)
    gift(b,.117,2.037,0,.399,teal)
  }
}

function burst(b,hue){
  for(let i=0;i<28;i++){
    const a=i*TAU/28,reach=i%2?1:.685+.174*sin(7.5*i)
    const x=reach*cos(a),y=reach*sin(a),z=.26*cos(i*12.7),c=i%3?hue:pearl
    b.part(dot,c,.826*x,.826*y,.826*z,.01,.139*reach,.01,a-PI/2,true)
    b.part(dot,c,x,y,z,.024,.024,.024,0,true)
    b.bulb(x,y,z,c,.932)
    if(i%2===0)b.bulb(x*.553,y*.553,z*.553,amber,.621)
  }
}

// All motion is derived from the caller's clock. Pausing, replaying or
// viewing the same group in a menu never needs a second animation loop.
export function town({Block,pine}){
  const root=new T.Group()
  root.name='town'
  const stages=[],skaters=[],horses=[],cars=[],fireworks=[]
  const spruce=new T.Group()
  root.add(spruce)
  batch(spruce,pine,0,spruceZ,treeSize,false)
  let ornaments
  function batch(parent,draw,...args){
    const b=new Block()
    draw(b,...args)
    const group=b.finish()
    parent.add(group)
    return group
  }
  function build(level){
    const stage=new T.Group()
    stage.name='town-'+level
    stages.push(stage)
    root.add(stage)
    if(level===0)batch(stage,square,pine)
    if(level===1){
      ornaments=batch(spruce,holiday)
      batch(stage,presents)
    }
    if(level===2){
      batch(stage,rink)
      for(let i=0;i<3;i++)skaters.push(batch(stage,skater,i))
    }
    if(level===3){
      batch(stage,carousel)
      for(let i=0;i<2;i++)horses.push(batch(stage,ponies,i))
    }
    if(level===4){
      batch(stage,tracks)
      for(let i=0;i<3;i++)cars.push(batch(stage,car,i))
    }
    if(level===5){
      for(const hue of [0xff4069,0x44eaff,amber,0xf16eff])fireworks.push(batch(stage,burst,hue))
    }
  }
  const collection=[]
  function update(level=0,time=0,calm=false,mask=0,gallery=true){
    // Move the tree, topper and collectible toys together. The clock
    // occupies the centre only in the race, never in the toy gallery.
    spruce.scale.setScalar(gallery?1:.652)
    spruce.position.set(gallery?0:-4.68,gallery?0:.115,gallery?0:-.87)
    const reached=T.MathUtils.clamp(Math.floor(level),0,5)
    while(stages.length<=reached)build(stages.length)
    for(let i=0;i<stages.length;i++)stages[i].visible=i<=reached
    if(ornaments)ornaments.visible=reached>=1
    const t=calm?0:time
    for(let i=0;i<12;i++){
      const owned=!!(mask&1<<i)
      if(!owned&&!collection[i])continue
      if(!collection[i]){
        const row=Math.floor(i/3),r=[3.04,2.73,2.28,1.77][row]
        const toy=collection[i]=ornament(i)
        const a=(i%3-1)*.86+(row%2?.13:-.13)
        toy.scale.setScalar(.68-row*.028)
        toy.position.set(r*sin(a),2.34+1.68*row,spruceZ+r*cos(a))
        spruce.add(toy)
      }
      const toy=collection[i]
      toy.visible=owned
      toy.rotation.set(-.19,(i%3-1)*.29+.17*sin(t*1.61+i),.076*sin(1.58*t+i))
    }
    if(reached>=2)for(let i=0;i<3;i++){
      const sk=skaters[i],a=t*.662+TAU*i/3+.292
      const r=2.069+.321*sin(3*a+i)
      sk.position.set(rinkX+r*sin(a),.521,parkZ+r*1.227*cos(a))
      sk.rotation.set(0,a+PI/2+.119*cos(3*a),.119*sin(4*a+i),'YXZ')
    }
    if(reached>=3)for(let i=0;i<2;i++){
      horses[i].position.set(wheelX,.254*sin(2.214*t+PI*i),parkZ)
      horses[i].rotation.y=.841*t+.153
    }
    if(reached>=4)for(let i=0;i<3;i++){
      const a=t*.949+.51-.536*i
      cars[i].position.set(railRadius*sin(a),plazaY-.127,spruceZ+railRadius*cos(a))
      cars[i].rotation.y=a
    }
    if(reached>=5)for(let i=0;i<4;i++){
      const shell=fireworks[i],u=calm?.61:(t/3.241+i*.25)%1
      shell.visible=gallery&&u<.87&&u>.021
      const side=i%2?1:-1,r=i<2?2.54:1.814
      shell.position.set(side*(i<2?6.48:11.21),10.994-.716*(i%3)-2.094*u*u,-11.871+i*.079)
      shell.scale.setScalar(r*(1-Math.exp(-5*u))*(1-T.MathUtils.smoothstep(u,.673,.89)))
    }
  }
  update()
  return {root,update}
}
