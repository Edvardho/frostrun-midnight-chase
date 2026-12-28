import * as T from 'three'

// The facade and each moving mechanism are baked once using the same mesh
// builder as the street. All rotations and lights follow the race clock.
const {PI,sin,cos}=Math,turn=2*PI
const {smoothstep}=T.MathUtils
const sides=[-1,1]
const ice=0xe6f7ff, ivory=0xffe6c6, brass=0xec8e30, gold=0xffc340, pearl=0xfff0a8
const teal=0x14798b, deep=0x112450, ink=0x081438, mint=0x5cfcff, coral=0xff4874
const faceY=7.65,front=-12.5
const forward=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2)
const plate=new T.CylinderGeometry(1,1,1,80)
const post=new T.CylinderGeometry(1,1,1,16)
const hoop=new T.TorusGeometry(1,.042,8,88)
const cogRing=new T.TorusGeometry(.89,.092,8,48)
const light=new T.SphereGeometry(1,8,6)
const icicle=new T.ConeGeometry(.063,1,7)

function disk(b,x,y,z,r,d,c,lit){
  b.part(plate,c,x,y,z,r,d,r,forward,lit)
}
function rim(b,x,y,z,r,c,lit){
  b.part(hoop,c,x,y,z,r,r,r,0,lit)
}
function bulb(b,x,y,z,r,c,when,halo){
  b.moving('ignite',0,0,when,()=>b.part(light,c,x,y,z,r,r*1.14,r,0,true))
  b.bulb(x,y,z+r,c,halo,when)
}
function flake(b,x,y,z,r){
  const spoke=(a,u,v,p,q,w,c)=>{
    const dx=p-u,dy=q-v
    b.cube(c,x+r*((u+p)*cos(a)-(q+v)*sin(a))*.5,
      y+r*((u+p)*sin(a)+(q+v)*cos(a))*.5,z,w*r,r*Math.hypot(dx,dy),.094,
      a-Math.atan2(dx,dy),.89)
  }
  for(let i=0;i<6;i++){
    const a=turn*i/6
    spoke(a,0,0,0,1,.077,gold)
    for(const s of sides){
      spoke(a,0,.4,.236*s,.603,.054,gold)
      spoke(a,0,.641,.173*s,.802,.053,pearl)
    }
    const px=x-r*sin(a),py=y+r*cos(a)
    b.ball(pearl,px,py,z,.065*r,.067*r,.068*r,.9)
    b.bulb(px,py,z+.08,pearl,1.05,1.27)
  }
  rim(b,x,y,z+.04,.241*r,pearl,1)
  disk(b,x,y,z+.08,.163*r,.15,pearl,1)
  b.bulb(x,y,z+.22,gold,1.62)
  b.bulb(x,y,z+.23,gold,3.54,1.25)
}

// Copper coping, deep blue mansard and little glowing dormers match
// the clockmaker's tower on the title screen.
function facade(b){
  const z=front,wall=z-1.96
  b.cube(0xd19c7e,0,5,wall,5.9,10,3.8,0,.42)
  b.cube(0x9e675b,0,2.48,z-.048,5.56,4.96,.21,0,.39)
  for(const [h,w,d,c] of [[.42,6.55,.65,0xac6954],[.85,6.32,.22,ivory],[2.99,6.31,.24,ivory],
    [3.15,6.41,.11,gold],[5,6.5,.14,brass],[5.16,6.52,.23,ivory],[9.85,6.46,.246,brass],
    [10.06,6.77,.25,ivory],[10.23,6.96,.17,ice]]){
    b.cube(c,0,h,wall,w,d,4.76,0,.5)
  }
  for(const s of sides){
    for(const x of [2.57*s,2.92*s]){
      b.part(post,ivory,x,5.28,z+.04,.18,9.37,.18,0,.44)
      for(const h of [1,2.78,3.4,4.76,5.42,9.6]){
        b.part(post,brass,x,h,z+.04,.217,.13,.217,0,.65)
        b.part(post,pearl,x,h+.09,z+.04,.223,.057,.223,0,.65)
      }
    }
    for(const y of [5.82,9.28]){
      b.cube(brass,s*2.158,y,z+.061,.41,.41,.163,PI/4,.75)
      bulb(b,2.158*s,y,z+.16,.116,mint,1.36,1.28)
    }
  }
  // Arched windows, mullions and snow pillows on the sills.
  for(const col of [-2,-1,0,1,2]){
    const x=col*1.035
    for(const [r,c,at] of [[.457,ivory,.13],[.376,deep,.19],[.31,0xffbc47,.23]]){
      disk(b,x,2.19,z+at,r,.08,c,.68)
      b.cube(c,x,1.643,z+at,2*r,1.12,.08,0,.68)
    }
    b.cube(brass,x,1.791,z+.277,.061,1.47,.085,0,.48)
    b.cube(brass,x,2.13,z+.28,.71,.065,.09,0,.48)
    b.ball(ice,x,1.14,z+.22,.46,.104,.18)
    b.bulb(x,1.98,z+.42,0xffad48,2.1,1.49+.054*Math.abs(col))
  }
  for(const s of sides)for(let i=0;i<10;i++){
    const x=(i+.5)*.331*s
    b.ball(ice,x,10.27,z+.428,.332,.12+.043*cos(i*4),.243)
    b.part(icicle,ice,x,10.104,z+.538,1,.19+.16*cos(i*5)**2,1,PI,.36)
  }

  // A concave silhouette, with a bright trim tracing each flared rib.
  const tiers=[[10.27,3.52],[10.63,2.98],[11.27,2.34],[12.35,1.56],[12.52,1.5]]
  for(let i=1;i<tiers.length;i++){
    const [y0,r0]=tiers[i-1],[y1,r1]=tiers[i]
    const g=new T.CylinderGeometry(r1,r0,y1-y0,40)
    b.part(g,i===4?gold:i%2?teal:0x155177,0,(y0+y1)/2,wall,1,1,.77,0,.41)
    for(let j=-4;j<=4;j++){
      const a=j*.34
      b.rod(gold,[(r0+.02)*sin(a),y0,wall+(r0+.02)*.77*cos(a)],
        [(r1+.02)*sin(a),y1,wall+(r1+.02)*.77*cos(a)],.047)
    }
  }
  for(const s of [0,-1,1]){
    const x=1.877*s, y=s===0?11.33:10.934, f=z+.344-.477*Math.abs(s)
    disk(b,x,y,f,.484,.54,ivory,.57)
    b.cube(ivory,x,y-.336,f,.966,.69,.52,0,.6)
    disk(b,x,y,f+.306,.315,.16,gold,1)
    b.cube(gold,x,y-.285,f+.31,.626,.587,.136,0,true)
    b.cube(brass,x,y-.184,f+.405,.062,.997,.08)
    b.cube(brass,x,y-.086,f+.406,.656,.077,.08)
    b.bulb(x,y,f+.53,gold,1.565,1.55)
    for(const k of sides)b.cube(ice,x+k*.281,y+.442,f+.18,.804,.168,.835,-k*.632,.68)
  }
  for(let i=0;i<14;i++){
    const a=i/14*turn
    const x=1.394*sin(a),v=wall+1.049*cos(a)
    b.part(post,brass,x,12.67,v,.052,.39,.052,0,.78)
    b.ball(gold,x,12.89,v,.089,.115,.089,.88)
  }
  b.part(hoop,gold,0,12.784,wall,1.39,1.043,1.28,forward,.89)
  b.part(post,gold,0,13.07,wall,.121,1.29,.121,0,.9)
  flake(b,0,13.951,wall,1.275)
}

function dial(b){
  const z=front+.42,y=faceY
  for(const [r,h,c,f] of [[2.568,0,deep,.43],[2.49,.12,brass,.56],[2.37,.22,gold,.76],
    [2.28,.27,0x964422,.5],[2.13,.32,ink,1],[1.545,.36,0x123467,1]]){
    disk(b,0,y,z+h,r,.127,c,f)
  }
  rim(b,0,y,z+.257,2.426,pearl,.81)
  rim(b,0,y,z+.349,2.147,gold,.85)
  rim(b,0,y,z+.43,1.52,0x3e959e,.44)
  for(let i=0;i<60;i++){
    const a=turn*i/60,x=sin(a),v=cos(a)
    if(i%5){
      b.ball(0xffcb72,1.958*x,y+1.958*v,z+.445,.032,.032,.03,.77)
    }else{
      b.cube(gold,1.773*x,y+1.773*v,z+.426,.126,.408,.064,-a,.94)
      b.cube(pearl,1.773*x,y+1.773*v,z+.47,.056,.373,.037,-a,1)
      if(i%15===0){
        for(const s of sides)b.cube(gold,1.784*x+s*.137*v,y+1.784*v-s*.137*x,
          z+.423,.049,.368,.069,-a,.85)
      }
    }
    if(i%2===0)bulb(b,x*2.293,y+v*2.293,z+.411,.066,pearl,1.25+.236*Math.min(i,60-i)/30,.925)
  }
  for(let i=0;i<12;i++){
    const a=turn*i/12
    b.cube(0x55afcf,sin(a)*1.357,y+cos(a)*1.357,z+.447,.068,.068,.04,PI/4,.7)
  }
  b.cube(0xb27b39,0,y-.81,z+.464,1.495,.521,.048,0,.67)
  b.cube(ink,0,y-.81,z+.505,1.437,.477,.05,0,1)
  b.ball(brass,0,y,z+.83,.217,.217,.115,.85)
  b.ball(pearl,0,y,z+.932,.109,.109,.083,1)
  b.bulb(0,y,z+1.02,pearl,1.54,1.25)
}

// The time window lives inside the clock, so it travels with the camera.
// Each reading is one small mesh, flipped at exactly the first stroke.
function reading(Block,digits,c){
  const b=new Block()
  const bars=[[0,.149,.124,.033],[.078,.079,.031,.116],[.078,-.079,.031,.116],
    [0,-.149,.124,.033],[-.078,-.079,.031,.116],[-.078,.079,.031,.116],[0,0,.124,.033]]
  const mask={0:63,2:91,3:79,5:109,9:111}
  for(let i=0;i<4;i++){
    const x=[-.506,-.219,.219,.506][i]
    for(const [j,[dx,y,w,h]] of bars.entries()){
      if(mask[digits[i]]&(1<<j))b.cube(c,x+dx,y,0,w,h,.029,0,true)
    }
  }
  for(const s of sides)b.ball(c,0,.067*s,0,.028,.028,.021,true)
  const part=b.finish()
  part.position.set(0,faceY-.81,front+.965)
  return part
}

function cog(Block,radius,teeth){
  const b=new Block()
  b.part(cogRing,brass,0,0,0,1,1,1,0,.65)
  rim(b,0,0,.08,.898,gold,.72)
  for(let i=0;i<teeth;i++){
    const a=i/teeth*turn
    b.cube(gold,sin(a),cos(a),0,3.01/teeth,.21,.172,-a,.66)
  }
  for(let i=0;i<6;i++){
    const a=i*PI/3
    b.cube(brass,.48*sin(a),.48*cos(a),0,.143,.79,.112,-a,.77)
    b.ball(pearl,.892*sin(a),.892*cos(a),.111,.048,.048,.048,.85)
  }
  disk(b,0,0,.052,.245,.21,brass,.75)
  disk(b,0,0,.156,.122,.11,pearl,.78)
  const part=b.finish()
  part.scale.setScalar(radius)
  return part
}

function hand(Block,length,width,c){
  const b=new Block()
  b.cube(brass,0,length*.393,0,width*1.52,length*1.112,.055,0,.68)
  b.cube(c,0,length*.393,.039,width,length*1.112,.05,0,1)
  const tip=width*1.58
  b.cube(c,0,length*.924,.045,tip,tip,.05,PI/4,.95)
  b.ball(c,0,-length*.19,0,width*.98,width*.98,.045,.93)
  return b.finish()
}

// The fuse runs from the dial down the tower and out past the camera.
// Wires, bulb shells and point halos are batched instead of using lights
// or a separate draw call for every ornament.
function festoons(b){
  const hues=[pearl,gold,coral,gold,mint]
  function strand(from,to,dip,count,delay,duration,r){
    let prev=from
    for(let i=0;i<=count;i++){
      const t=i/count,x=from[0]+(to[0]-from[0])*t
      const y=from[1]+(to[1]-from[1])*t-dip*4*t*(1-t)
      const z=from[2]+(to[2]-from[2])*t
      const pt=[x,y,z]
      if(i)b.rod(0x1c3455,prev,pt,.021)
      prev=pt
      b.cube(brass,x,y-.54*r,z,.61*r,1.2*r,.61*r,0,.27)
      bulb(b,x,y-1.48*r,z,r,hues[i%5],delay+duration*t,r*12.3)
    }
  }
  for(const s of sides){
    strand([s*2.43,9.43,-12.1],[s*6.86,7.88,-9.6],1.22,12,1.44,.37,.105)
    strand([s*6.86,7.88,-9.6],[s*14.23,6.12,-9.52],1.595,19,1.81,.42,.121)
    strand([s*2.525,6.32,-12.11],[s*12.69,5.87,-8.99],1.92,27,1.58,.72,.125)
    strand([s*6.86,7.88,-9.6],[s*4.931,4.78,2.87],1.61,26,1.88,1.04,.104)
    strand([s*.04,3.42,-11.87],[s*4.56,4.69,-5.24],1.34,18,1.61,1,.081)
    strand([s*4.56,4.69,-5.24],[s*2.84,2.81,-2.14],.966,9,2.61,.39,.082)
    for(const [x,y,z,time] of [[6.86,7.88,-9.6,1.81],[14.23,6.12,-9.52,2.23],
      [12.69,5.87,-8.99,2.30],[4.56,4.69,-5.24,2.61],[2.84,2.81,-2.14,3]]){
      b.part(post,deep,s*x,y/2,z,.074,y,.074,0,.35)
      b.part(post,deep,s*x,.284,z,.16,.568,.16,0,.33)
      for(const h of [.11,.55,y-.195])b.part(post,brass,s*x,h,z,.129,.072,.129,0,.73)
      b.ball(ice,s*x,.051,z,.242,.11,.266)
      b.ball(brass,s*x,y,z,.149,.158,.15,.57)
      bulb(b,s*x,y+.192,z,.133,gold,time,1.56)
    }
  }
}

export function frostCity(Block){
  const b=new Block()
  facade(b)
  dial(b)
  festoons(b)
  const gears=[]
  for(const side of [-1,0,1]){
    const x=side*1.492,y=4.027+Math.abs(side)*.327,r=side===0?.896:.621
    disk(b,x,y,front+.23,1.14*r,.184,deep,.57)
    const gear=cog(Block,r,side===0?16:11)
    gear.position.set(x,y,front+.397)
    gears.push(gear)
  }
  const root=b.finish()
  root.name='Frost City'
  const hour=hand(Block,1.17,.145,gold),minute=hand(Block,1.65,.084,pearl)
  const second=hand(Block,1.844,.039,coral)
  hour.position.set(0,faceY,front+.971)
  minute.position.set(0,faceY,front+1.062)
  second.position.set(0,faceY,front+1.15)
  minute.name='Minute hand'
  const before=reading(Block,'2359',pearl),after=reading(Block,'0000',mint)
  root.add(hour,minute,second,before,after,...gears)
  function update(age,calm){
    // A minute compressed into one sweep. At the bell the hands meet at XII.
    const strike=smoothstep(age,.253,1.25)
    before.visible=age<1.25
    after.visible=!before.visible
    minute.rotation.z=(1-strike)*turn/60
    hour.rotation.z=minute.rotation.z/12
    second.rotation.z=-turn*strike
    second.visible=!calm&&age>.25&&age<1.244
    const winding=.179*smoothstep(age,.08,.29)+strike*.611+.168*smoothstep(age,1.25,2.22)
    const angle=calm?0:turn*(winding+Math.max(0,age-1.25)*.052)
    gears[0].rotation.z=angle*16/11+.29
    gears[1].rotation.z=-angle
    gears[2].rotation.z=angle*16/11-.12
  }
  return {root,update}
}
