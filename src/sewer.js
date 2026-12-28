import * as T from 'three'

const {PI, sin, cos} = Math
const iron=0x203965, shadow=0x0b1936, brass=0xff952f, gold=0xffcd46
const frost=0x80faff, ruby=0xf5324b, white=0xf1ffff
const axisZ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI/2)
const axisX=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),PI/2)
const face=new T.PlaneGeometry().rotateX(PI/2)
const water=new T.PlaneGeometry(1,1,1,16).rotateX(-PI/2)
const glint=new T.ShapeGeometry(new T.Shape([
  [-.5,0],[-.26,-.43],[.38,-.29],[.5,0],[.21,.36],[-.3,.27]
].map(p=>new T.Vector2(...p)))).rotateX(-PI/2)
// Every block meets its neighbour on an identical ring. Only the number of
// longitudinal subdivisions falls off with distance, preserving the silhouette.
const mains=[16,8].map(n=>new T.CylinderGeometry(1,1,1,20,n,true))
const returns=[16,8].map(n=>new T.CylinderGeometry(1,1,1,14,n,true))
const cable=new T.CylinderGeometry(1,1,1,10,16,true)
const pipe=new T.CylinderGeometry(1,1,1,16)
const endPlate=new T.CircleGeometry(1,20)
const bolt=new T.CylinderGeometry(1,1,1,6)
const sleeve=(profile,n)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)
const collar=sleeve([[.78,-.5],[1,-.36],[1,.36],[.78,.5]],20)
const band=sleeve([[.9,-.5],[1,-.35],[1,.35],[.9,.5]],20)
const socket=sleeve([[1,-.5],[1,-.26],[.81,-.11],[.71,.31],[.6,.5]],16)
const stream=sleeve([[1.1,-.5],[.82,-.36],[.78,-.22],[.95,.4],[1,.5]],16)
const wheel=new T.TorusGeometry(.91,.09,8,32)
const wheelSide=new T.TorusGeometry(.94,.06,6,32).rotateY(PI/2)
const valveFace=new T.RingGeometry(.69,.82,18)
const ripple=new T.RingGeometry(.955,1,24).rotateX(-PI/2)
const rounded=new T.SphereGeometry(1,12,8)
const wall=new T.PlaneGeometry().rotateY(PI/2)
const archFace=new T.RingGeometry(6.43,7.16,32,1,0,PI)
const trim=new T.RingGeometry(6.59,6.69,32,1,0,PI)

// Inside of the barrel vault. Keep one unbroken shell behind the brick joints.
// The two detail levels share the same cross-section at each end of the block.
function vault(steps){
  const g=new T.CylinderGeometry(1,1,1,32,steps,true,PI/2,PI).rotateX(PI/2)
  g.index.array.reverse()
  for(let i=0;i<g.attributes.normal.array.length;i++)g.attributes.normal.array[i]*=-1
  return g
}
const ceiling=[vault(16),vault(8)], rib=vault(1)
const spring=2.34, radius=7.04

export function sewer({Block,small,spire},variant,far){
  const b=new Block(far)
  const glow=[0x31ffe8,0x68daff,0xd387ff][variant]
  const enamel=[0xe3602a,0x02c4ba,0xbe4069][variant]
  const bricks=[0x42618a,0x366687,0x466897,0x326081,0x4c6a93,0x477593]

  const detail=far?1:0
  b.part(ceiling[detail],0x243b62,0,spring,0,radius,radius,16)
  if(!far){
    const r=radius-.085
    for(let i=0;i<32;i++){
      const a=PI*((i+.5)/32-.5)
      const width=2*r*Math.tan(PI/64)-.027
      for(let j=0;j<=10;j++){
        const start=-8+(j-(i%2)*.5)*1.6
        const z0=Math.max(start,-8),z1=Math.min(start+1.6,8)
        if(z0>=z1)continue
        b.part(face,bricks[(i*7+j*j+3*variant)%6],-r*sin(a),spring+r*cos(a),(z0+z1)/2,width,1,z1-z0-.033,a)
      }
    }
  }

  for(const z of [-5,3]){
    b.part(rib,iron,0,spring,z,6.43,6.43,.44)
    b.part(archFace,0x3c7f99,0,spring,z+.22,1,1,1)
    b.part(trim,glow,0,spring,z+.23,1,1,1,0,true)
    for(const s of [-1,1]){
      b.cube(iron,s*6.79,1,z,.72,2.7,.44)
      b.cube(glow,s*6.64,1,z+.23,.1,2.7,.022,0,true)
    }
    if(far)continue
    for(let i=1;i<16;i++){
      const a=PI*(i/16-.5)
      b.cube(iron,-6.8*sin(a),spring+6.8*cos(a),z+.23,.081,.67,.06,a)
      b.ball(brass,-6.86*sin(a),spring+6.86*cos(a),z+.28,.068,.068,.048,.45)
    }
  }

  // Festoon lights and a different centrepiece on each span.
  function festoon(){
    const light=[gold,ruby,frost,0xff85dd,0x6fff9a]
    let prev
    for(let i=-12;i<=12;i++){
      const x=i*.4,y=6.9+.48*Math.sin(x*PI/4.8)**2,z=3.36
      if(!far && prev)b.rod(shadow,prev,[x,y,z],.032)
      prev=[x,y,z]
      const tint=light[(i+15+variant)%light.length]
      if(!far){
        b.cube(brass,x,y-.06,z,.083,.15,.08)
        b.ball(tint,x,y-.18,z,.09,.13,.09,true)
      }
      b.bulb(x,y-.18,z,tint,.84)
    }
    if(far)return
    const y=8.03,z=3.42
    if(variant===0){
      for(let i=0;i<6;i++){
        const a=i*PI/3
        b.cube(frost,-.37*sin(a),y+.37*cos(a),z,.072,.76,.072,a,true)
        for(const s of [-1,1]){
          const t=a+s*PI/4
          b.cube(frost,-.42*sin(a)-.17*sin(t),y+.42*cos(a)+.17*cos(t),z,.061,.34,.061,t,true)
        }
      }
      b.bulb(0,y,z,frost,2.1)
    }else if(variant===1){
      b.part(wheel,gold,0,y,z,.82,.82,.82,0,.4)
      for(let i=0;i<18;i++){
        const x=.65*sin(i*PI/9),h=.65*cos(i*PI/9)
        b.ball(i%2?0x148367:0x05a97d,x,y+h,z,.23,.23,.21)
        b.ball(i%3?ruby:gold,x,y+h,z+.19,.094,.094,.094,.56)
      }
      for(const s of [-1,1])b.part(small,ruby,s*.18,y-.54,z+.27,.25,.16,.12,s*.36)
    }else{
      for(let i=0;i<5;i++){
        const a=i*2*PI/5
        b.part(spire,gold,-.43*sin(a),y+.43*cos(a),z,.32,.82,.14,a,true)
      }
      b.ball(gold,0,y,z,.39,.39,.17,true)
      b.bulb(0,y,z,brass,2.2)
    }
  }
  festoon()

  function channel(s){
    b.cube(0x244671,s*7.21,1,0,.34,2.7,16)
    b.part(water,0x066983,s*5.77,-.175,0,2.72,1,16,0,.32)
    b.part(water,0x1397ae,s*5.43,-.17,0,1.35,1,16,0,.39)
    b.part(water,0x23becd,s*4.94,-.165,0,.31,1,16,0,.46)
    b.cube(iron,s*4.57,-.06,0,.34,.54,16)
    b.cube(0x61dfec,s*4.435,.13,0,.066,.094,16,0,true)
    if(far)return
    // Brickwork continues down to the high-water mark.
    for(let i=0;i<4;i++){
      for(let j=0;j<=10;j++){
        const z0=-8+(j-(i%2)*.5)*1.6
        const start=Math.max(-8,z0),end=Math.min(8,z0+1.6)
        if(start>=end)continue
        b.part(wall,bricks[(i+2*j+variant)%6],s*7,.115+i*.635,(start+end)/2,1,.6,end-start-.032,s===1?PI:0)
      }
    }
    // Break the lantern reflections into tapered bands. Keep them just
    // above the water, with a darker strip along the wall below the pipes.
    for(const z of [-5,3]){
      for(let j=-5;j<=5;j++){
        const width=(1.74-.21*Math.abs(j))*(.84+.16*cos(j*5))
        b.part(glint,z>0?0xffbe6e:glow,s*(4.86+width*.5+.09*cos(j*4)),-.151,z+j*.24,width,1,.13+.072*sin(j),0,.54-.059*Math.abs(j))
      }
    }
    for(let j=0;j<16;j++){
      const z=j-7.5
      b.cube(j%4?0x4681a0:brass,s*4.57,.23,z,.34,.118,.968,0,.23)
      b.cube(j%4?iron:gold,s*4.425,.086,z,.05,.21,.21)
      for(let i=0;i<3;i++){
        const x=5.1+.53*i+.18*sin(12*j+3*i+s)
        b.part(glint,(i+j)%3?0x59dff5:0xb5fff6,s*x,-.155,z+.2*sin(j-i),.07+.039*sin(i+2*j),1,.44+.19*cos(x*z),0,.6)
      }
    }
  }

  function plumbing(s){
    b.part(mains[detail],enamel,s*5.87,3.01,0,.51,16,.51,axisZ,.3)
    b.part(returns[detail],0x188da0,s*5.59,4.24,0,.26,16,.26,axisZ,.37)
    // At the tunnel entrance there is no preceding block covering these ends.
    b.part(endPlate,iron,s*5.87,3.01,7.99,.51,.51,1)
    b.part(endPlate,iron,s*5.59,4.24,7.99,.256,.256,1)
    if(!far){
      b.part(cable,brass,s*6.37,2.27,0,.124,16,.124,axisZ,.38)
      b.part(endPlate,iron,s*6.37,2.27,7.99,.12,.12,1)
      for(const [x,y,r] of [[5.87,3.01,.59],[5.59,4.24,.311]]){
        b.part(collar,iron,s*x,y,7.78,r,.44,r,axisZ,.24)
        b.part(band,brass,s*x,y,7.78,r+.022,.121,r+.022,axisZ,.41)
      }
    }
    for(const z of [-5,3]){
      // The service bracket ties into an arch rib, behind both lines.
      // It also carries the lamp clear of the return line.
      b.cube(iron,s*6.37,3.47,z,.59,2.08,.32)
      b.cube(iron,s*5.8,4.8,z,1.98,.19,.3)
      if(!far){
        b.cube(iron,s*6.2,4.24,z,1.18,.19,.24)
        b.cube(iron,s*6.3,2.32,z,.44,.28,.28)
        b.cube(brass,s*6.32,4.8,z,.21,.23,.36,0,.32)
        for(const [x,y,r] of [[5.87,3.01,.6],[5.59,4.24,.311]]){
          b.part(collar,shadow,s*x,y,z,r,.52,r,axisZ,.22)
          b.part(band,brass,s*x,y,z,r+.02,.166,r+.02,axisZ,.39)
        }
        for(const dy of [-1,1])b.part(bolt,brass,s*6.28,3.65+dy*.102,z+.174,.067,.067,.067,axisZ,.48)
      }
      const lamp=z>0?0xffd073:glow
      const x=s*4.86
      b.part(pipe,lamp,x,4.16,z,.339,.804,.339,0,true)
      b.bulb(x-s*.09,4.15,z+.34,lamp,3.5)
      if(far)continue
      for(const dy of [-1,1]){
        b.part(socket,iron,x,4.16+dy*.536,z,.367,.392,.367,dy<0?PI:0,.14)
        b.part(band,brass,x,4.16+dy*.4,z,.4,.103,.4,0,.42)
      }
      b.part(bolt,brass,x,3.43,z,.255,.077,.255,0,.35)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        const xx=x+.34*sin(a),zz=z+.34*cos(a)
        b.rod(iron,[xx,3.8,zz],[xx,4.52,zz],.025)
      }
    }
  }

  // Both the handwheel and outfall use the same cast tee. The top of
  // the reducer fits entirely inside the coloured line, hiding the join.
  function branch(s,z){
    const x=s*5.87
    b.part(socket,0x1f758c,x,2.2,z,.419,1.07,.419,0,.28)
    b.part(band,iron,x,2.404,z,.348,.12,.348,0,.21)
    b.part(band,brass,x,1.766,z,.456,.126,.456,0,.42)
  }

  function valve(s,z){
    const x=s*5.77,y=1.5
    if(far){
      b.tube(iron,x,2.13,z-.52,.31,1.2)
      b.part(valveFace,ruby,x,y,z,1,1,1,0,.45)
      return
    }
    branch(s,z-.72)
    b.part(rounded,iron,s*5.87,y,z-.72,.417,.409,.433,0,.24)
    b.part(pipe,iron,s*6.37,y,z-.72,.203,1.38,.203,axisX,.23)
    b.part(pipe,shadow,x,y,z-.355,.167,.677,.167,axisZ,.18)
    b.part(band,brass,x,y,z-.26,.224,.128,.224,axisZ,.39)
    b.part(wheel,ruby,x,y,z,.82,.82,.82,0,.42)
    for(let j=0;j<3;j++)b.cube(ruby,x,y,z,.104,1.526,.115,j*PI/3,.25)
    b.part(pipe,brass,x,y,z+.04,.187,.233,.187,axisZ,.46)
    b.part(bolt,iron,x,y,z+.16,.112,.061,.112,axisZ,.26)
    b.part(bolt,gold,x,y,z+.189,.053,.024,.053,axisZ,.38)
    // Separate the grille from the radial feed line and the arch foot.
    const grate=z+.81
    b.part(pipe,shadow,s*6.91,1.01,grate,1.21,.38,1.21,axisX)
    b.part(collar,iron,s*6.78,1.01,grate,1.245,.36,1.245,axisX,.23)
    b.part(wheelSide,0x4eb2c7,s*6.616,1.01,grate,1.27,1.27,1.27,0,.39)
    for(let i=-3;i<=3;i++)b.cube(0x637b98,s*6.685,1.01,grate+.3*i,.105,2*Math.sqrt(1.37-.09*i*i),.086)
    b.cube(iron,s*6.646,1.01,grate,.087,.113,2.313)
  }

  function cascade(s,z){
    const x=s*5.87
    if(far){
      b.tube(frost,x,1.26,z,.38,2.77)
      return
    }
    branch(s,z)
    b.part(pipe,iron,x,1.617,z,.417,.15,.417,0,.24)
    b.part(stream,0x1ad0e2,x,.693,z,.367,1.744,.367,0,.5)
    b.part(ripple,0x5de6ef,x,-.141,z,1.012,1,1.21,0,.52)
    b.part(ripple,frost,x,-.126,z,.797,1,.901,0,true)
    for(let j=0;j<8;j++){
      const t=j*PI/4
      // Strands contract with the stream and terminate in the foam.
      b.rod(0x87f0ff,[x+.303*sin(t),.054,z+.303*cos(t)],[x+.357*sin(t),1.547,z+.357*cos(t)],.033)
      b.ball(j%2?frost:white,x+.439*sin(t),-.081,z+.439*cos(t),.238,.22+.113*cos(3*t),.243,.58)
      b.moving('spray',x,z,t,()=>b.ball(white,x+.599*sin(t),.24+.19*sin(2*t),z+.599*cos(t),.05,.092,.05,true))
    }
    b.bulb(x,.15,z+.35,frost,1.86)
  }

  // A rubber duck in a bobble hat, floating just outside the kerb.
  function duck(s,z,r){
    // A free-floating toy bobs, but its wake stays on the channel surface.
    if(!far)b.part(ripple,frost,s*5.63,-.126,z,.766*r,1,.968*r,0,.82)
    b.moving('duck',s*5.63,z,z,()=>rubberDuck(s,z,r))
  }
  function rubberDuck(s,z,r){
    const x=s*5.63,y=-.084
    function blob(col,dx,dy,dz,w,h=w,d=w){
      if(w>.385)b.part(rounded,col,x+s*dx*r,y+dy*r,z+dz*r,w*r,h*r,d*r,0,.21)
      else b.ball(col,x+s*dx*r,y+dy*r,z+dz*r,w*r,h*r,d*r,.21)
    }
    if(far){
      b.part(small,gold,x,y+.31*r,z,.61*r,.54*r,.74*r)
      b.part(small,gold,x,y+.81*r,z+.33*r,.447*r,.447*r,.447*r)
      b.part(small,ruby,x,y+1.18*r,z+.31*r,.398*r,.38*r,.398*r)
      return
    }
    blob(gold,0,.28,0,.6,.46,.74)
    blob(brass,-.48,.29,0,.18,.276,.42)
    blob(gold,-.1,.81,.33,.447)
    blob(0xee501a,-.27,.655,.685,.319,.089,.226)
    blob(0xff8421,-.27,.712,.695,.34,.093,.239)
    for(const dir of [-1,1]){
      const dx=-.2+.22*dir,dz=.663+.078*dir
      blob(shadow,dx,.9,dz,.078)
      blob(white,dx-.032,.93,dz+.05,.024)
      blob(0xff7948,dx+.05*dir,.775,dz-.023,.072,.042,.054)
    }
    blob(ruby,-.1,1.18,.31,.397,.38,.398)
    blob(white,-.1,1.12,.31,.461,.104,.451)
    blob(white,-.16,1.57,.34,.145)
  }

  for(const s of [-1,1]){
    channel(s)
    plumbing(s)
    valve(s,s>0?5.8:-2.42)
    if(variant===0){
      cascade(s,s>0?-1.6:5.48)
      duck(s,s>0?1.47:-5.68,.78)
    }else if(variant===1){
      for(let j=0;j<3;j++)duck(s,(s>0?1.73:6.42)-j*1.78,1.06-j*.22)
    }else{
      for(const z of s>0?[-6.34,-2.14,1.78]:[-6.66,.86,5.67])cascade(s,z)
    }
  }
  return b.finish()
}
