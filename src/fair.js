import * as T from 'three'

const {PI,sin,cos} = Math
const ice=0xeaf6ff, cream=0xffefca, cherry=0xe81b42, mint=0x00bba4, berry=0xde2782
const gold=0xffb629, amber=0xffd970, cocoa=0x762640, navy=0x341e45
const sweets=[cherry,mint,berry,0x5352cf]
const sides=[-1,1]

function surface(draw){
  const vertices=[],faces=[]
  draw(vertices,faces)
  const g=new T.BufferGeometry()
  g.setIndex(faces)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.computeVertexNormals()
  return g
}

const jewel=surface((v,f)=>{
  v.push(0,0,.29,0,0,-.29)
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=i%2?.51:1,p=i+2,q=2+(i+1)%10
    v.push(sin(a)*r,cos(a)*r,0)
    f.push(0,q,p,1,p,q)
  }
})
const flag=surface((v,f)=>{
  v.push(-.5,0,0,.5,0,0,.07,-1,.21)
  f.push(0,2,1)
})
const gable=surface((v,f)=>{
  for(const s of sides){
    const i=v.length/3
    v.push(s,0,-1,s,0,1,s,1,0)
    if(s<0)f.push(i,i+1,i+2)
    else f.push(i,i+2,i+1)
  }
})
const drum=new T.CylinderGeometry(1,1,1,16)
const shell=new T.CylinderGeometry(1,1,1,16,1,true)
const dots=new T.SphereGeometry(1,5,3)
const round=new T.SphereGeometry(1,12,8)
const swirl=surface((v,f)=>{
  for(let k=0;k<6;k++){
    for(let i=0;i<=6;i++){
      const t=i/6,r=.05+.95*t
      for(const offset of [0,.5]){
        const a=PI*(k+offset)/3+t*1.52
        v.push(r*cos(a),r*sin(a),.28)
      }
      const p=v.length/3-4
      if(i)f.push(p,p+2,p+3,p,p+3,p+1)
    }
  }
})

// Alternating fabric panels with a drooping valance along the outer rim.
// Each pair bakes down to the same material as the rest of the block.
function canopy(parity,far){
  return surface((v,f)=>{
    const slices=far?1:4
    for(let i=parity;i<16;i+=2){
      const rings=far?[[1,-.28],[1,0],[.01,1.96]]:
        [[1,-.22],[1.006,-.08],[1,0],[.73,.34],[.32,1.13],[.017,1.96]]
      for(let j=0;j<=slices;j++){
        const a=(i+j/slices)*PI/8,t=sin(PI*j/slices)
        rings.forEach(([r,h],k)=>{
          const radius=r*(1+.018*t)
          v.push(radius*sin(a),h-(k===0?.19*t:0),radius*cos(a))
          if(!j||!k)return
          const p=v.length/3-2,q=p-rings.length
          f.push(q,p,p+1,q,p+1,q+1)
        })
      }
    }
  })
}
const striped=[[canopy(0,false),canopy(1,false)],[canopy(0,true),canopy(1,true)]]

function house(b,s,z,index){
  const y=5.86+index*.47
  const dough=[0xb55732,0xdd733b,0xc45c3d,0x985140][index]
  // Keep the rear wall inside the island shared with the two side streets.
  const x=s*9.17
  b.cube(dough,x,y/2,z,.54,y,8)
  b.part(gable,dough,x,y,z,.27,3.2,4)
  for(const k of sides){
    const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),k*Math.atan(.8))
    b.cube(ice,s*8.92,y+1.79,z+1.94*k,1.31,.37,4.98,q)
    if(b.far)continue
    b.cube(cocoa,s*8.59,y+1.51,z+1.94*k,.52,.33,4.98,q)
    b.cube(cream,s*8.27,y+1.51,z+1.94*k,.11,.095,4.98,q)
    for(let j=0;j<7;j++){
      const dz=.31+.55*j,yy=y+3.45-.8*dz
      b.part(dots,ice,s*8.32,yy,z+k*dz,.19,.28+.13*cos(j*4),.33)
      b.part(dots,sweets[(j+index)%4],s*8.26,yy+.31,z+k*dz,.16,.18,.17,0,.53)
    }
  }
  for(const k of [-1,0,1]){
    const zz=z+2.35*k,yy=k?y-1.23:y+.25
    b.cube(0xffad48,s*8.87,yy,zz,.12,1.79,1.33,0,true)
    if(b.far)continue
    for(const dir of sides){
      b.cube(cocoa,s*8.78,yy,zz+dir*.73,.25,2,.15)
      b.cube(cream,s*8.78,yy+dir*.96,zz,.3,.16,1.65)
    }
    b.cube(cocoa,s*8.78,yy,zz,.17,.1,1.38)
    b.cube(cocoa,s*8.78,yy,zz,.17,1.86,.1)
    b.ball(ice,s*8.69,yy-.86,zz,.25,.19,.88)
    b.bulb(s*8.57,yy+.28,zz,0xff9634,2.4)
  }
  if(b.far)return
  const chimney=z+(index%2?2.45:-2.45)
  b.cube(cocoa,x,y+2.53,chimney,.94,2.74,.94)
  b.cube(dough,x,y+3.82,chimney,1.14,.42,1.14)
  b.ball(ice,x,y+4.03,chimney,.82,.22,.79)
  b.part(jewel,amber,s*8.82,y+1.94,z,.49,.49,.49,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-s*PI/2),true)
}

function parcel(b,colour,x,y,z,r){
  b.cube(colour,x,y+r*.5,z,r,r,r)
  b.cube(colour,x,y+r*.9,z,r*1.1,r*.26,r*1.1)
  b.cube(gold,x,y+r*.5,z,r*1.12,r*1.09,r*.19,0,.42)
  b.cube(gold,x,y+r*.5,z,r*.19,r*1.09,r*1.12,0,.42)
  for(const s of sides)b.part(dots,gold,x+.2*r*s,y+1.16*r,z,.26*r,.15*r,.18*r,.46*s,.35)
}

function lollipop(b,x,z,a,colour,height){
  const face=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a)
  const axis=new T.Quaternion().setFromEuler(new T.Euler(PI/2,a,0,'YXZ'))
  b.tube(cream,x,(height+.95)/2,z,.046,height-.95)
  b.part(drum,cream,x,height,z,.441,.197,.441,axis)
  b.part(swirl,colour,x,height,z,.433,.433,.433,face,.27)
  b.part(round,colour,x,1.116,z,.291,.212,.274,0,.26)
  b.part(dots,gold,x,height-.49,z,.102,.107,.099,0,.58)
}

// Toy horses on poles around the drum, facing along the tangent of the circle.
function horse(b,x,y,z,a,colour){
  const point=(u,h)=>[x+cos(a)*u,y+h,z-sin(a)*u]
  const turn=new T.Quaternion().setFromEuler(new T.Euler(0,a,0))
  const oval=(c,u,h,w,r,d,tilt=0)=>{
    turn.setFromEuler(new T.Euler(0,a,tilt,'YXZ'))
    b.part(dots,c,...point(u,h),w,r,d,turn)
  }
  b.rod(gold,[x,.74,z],[x,3.62,z],.05)
  oval(cream,0,0,.59,.32,.27)
  oval(colour,-.055,.186,.32,.175,.306)
  oval(colour,.288,.43,.143,.386,.213,-.34)
  oval(cream,.448,.354,.234,.42,.182,-.46)
  oval(cream,.677,.597,.339,.178,.207,-.33)
  oval(colour,-.56,-.075,.163,.383,.136,-.72)
  for(const k of sides){
    oval(cream,.322*k,-.243,.127,.352,.132,k*.74)
    oval(cocoa,.525*k,-.468,.135,.136,.14)
    const [ex,ey,ez]=point(.624,.674)
    b.ball(navy,ex+.177*k*sin(a),ey,ez+.177*k*cos(a),.046)
  }
  oval(cream,.486,.821,.095,.15,.087,.24)
}

function tent(b,s,z,index,carousel,candy){
  const x=s*7.58, colour=sweets[index], R=2.62
  const roof=striped[Number(b.far)]
  b.part(roof[0],colour,x,3.44,z,R,1,R,0,.18)
  b.part(roof[1],carousel?gold:cream,x,3.44,z,R,1,R)
  b.part(dots,gold,x,5.42,z,.17,.22,.17,0,.67)
  b.part(shell,colour,x,.58,z,2.34,.57,2.34)
  b.part(shell,0xffaa4b,x,1.99,z,carousel?.69:1.55,2.46,carousel?.69:1.55,0,true)
  b.part(jewel,amber,x,5.97,z,.448,.448,.448,0,true)
  b.bulb(x,5.96,z+.11,gold,1.95)
  if(b.far){
    for(let j=0;j<8;j++){
      const a=j*PI/4
      if(s*sin(a)-cos(a)>.76)continue
      b.rod(cocoa,[x+2.18*sin(a),.82,z+2.18*cos(a)],[x+2.18*sin(a),3.29,z+2.18*cos(a)],.064)
      b.bulb(x+R*sin(a),3.15,z+R*cos(a),amber,1.3)
    }
    return
  }
  b.spot(x,z,5.51,5.51)
  b.part(drum,0xe68c47,x,.891,z,2.41,.138,2.41)
  b.part(drum,cocoa,x,3.137,z,2.46,.103,2.46)
  b.part(shell,gold,x,3.388,z,2.68,.083,2.68,0,.62)
  b.part(shell,gold,x,.397,z,2.366,.089,2.366,0,.54)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    if(s*sin(a)-cos(a)>.76)continue
    const xx=x+2.66*sin(a),zz=z+2.66*cos(a)
    b.part(dots,amber,xx,3.197,zz,.094,.12,.094,0,true)
    b.bulb(xx,3.197,zz+.05,amber,1.03)
    b.part(jewel,cream,x+2.355*sin(a),.646,z+2.355*cos(a),.146,.146,.146,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a),true)
    if(carousel||i%2)continue
    b.tube(cocoa,x+2.18*sin(a),1.99,z+2.18*cos(a),.083,2.32)
    b.part(dots,amber,x+1.96*sin(a),2.88,z+1.96*cos(a),.15,.22,.15,0,true)
    b.bulb(x+1.96*sin(a),2.88,z+1.96*cos(a),amber,1.94)
  }
  if(carousel){
    for(let j=0;j<6;j++){
      const a=j*PI/3+.26
      b.moving('carousel',x,z,j*PI,()=>horse(b,x+1.78*sin(a),1.69+.38*(j%2),z+1.78*cos(a),a,sweets[j%4]))
    }
  }else{
    for(let i=1;i<16;i+=2){
      const a=i*PI/8
      if(s*sin(a)-cos(a)>.76)continue
      const xx=x+2.045*sin(a),zz=z+2.045*cos(a)
      const hue=sweets[((i-1)/2+index+1)%4]
      if(candy)lollipop(b,xx,zz,-s*.762,hue,2.026+.218*sin(i))
      else{
        parcel(b,hue,xx,.96,zz,.553+.056*sin(i))
        if(i%4===1)parcel(b,berry,xx,1.655+.056*sin(i),zz,.364)
      }
      b.part(dots,colour,x+1.5*sin(a),3.043,z+1.5*cos(a),.64,.32,.671)
    }
  }
}

// A gingerbread greeter with icing cuffs, sugar buttons and a peppermint bow.
function cookie(b,s,index){
  const x=s*5.94, dough=0xd97230, trim=sweets[index]
  const angle=-s*.69, turn=new T.Quaternion()
  function candy(col,u,y,w,h,d,depth=0,tilt=0,lit=false){
    turn.setFromEuler(new T.Euler(0,angle,tilt,'YXZ'))
    b.part(!b.far&&Math.max(w,h)>.15?round:dots,col,x+cos(angle)*u+sin(angle)*depth,y,
      -sin(angle)*u+cos(angle)*depth,w,h,d,turn,lit)
  }
  b.spot(x,0,3.27,1.98)
  for(const k of sides){
    const waving=k===-s
    candy(dough,k*.381,.822,.291,.629,.252,0,k*.46)
    candy(dough,k*.775,waving?2.104:1.602,.696,.249,.258,0,k*(waving?.894:-.446))
    candy(cream,k*(waving?.986:1.059),waving?2.378:1.468,.081,.278,.269,0,k*(waving?.894:-.446))
  }
  candy(dough,0,1.504,.592,.756,.353)
  candy(dough,0,2.88,.925,.912,.524)
  for(const k of sides){
    candy(navy,k*.263,2.991,.084,.144,.069,.481)
    candy(cream,k*.286,3.051,.028,.034,.027,.539,0,true)
    candy(0xff485c,k*.475,2.788,.152,.108,.069,.442)
    candy(trim,k*.213,2.096,.228,.186,.101,.315,k*.259,.28)
  }
  candy(gold,0,2.086,.118,.123,.123,.398,0,.62)
  for(let i=-5;i<=5;i++)candy(cream,i*.065,2.488+i*i*.0055,.059,.046,.048,.464)
  for(let i=0;i<3;i++)candy(sweets[(index+i)%4],0,1.74-i*.27,.088,.091,.087,.355,0,.39)
  candy(trim,0,3.574,.831,.15,.515,0,.08)
  candy(trim,-.11,3.868,.509,.446,.411,0,.15)
  candy(ice,-.35,4.259,.177,.177,.177)
}

const sugarStripe=surface((v,f)=>{
  for(let j=0;j<=96;j++){
    const a=PI*j/6
    for(const dy of [0,.49])v.push(sin(a),j/12+dy,cos(a))
    const i=2*j
    if(i)f.push(i-2,i,i+1,i-2,i+1,i-1)
  }
})

function lights(b,variant){
  const z=2.86, top=8.33
  for(const s of sides){
    const x=s*4.98
    b.part(shell,cherry,x,4.34,z,.154,8.07,.154)
    if(!b.far){
      b.part(sugarStripe,cream,x,.49,z,.165,.917,.165)
      b.spot(x,z,1.6,1.59)
      b.tube(navy,x,.702,z,.29,.793)
      for(const h of [.48,1.051,3.67,4.63,top])b.part(drum,gold,x,h,z,.282,.112,.282,0,.41)
    }
    b.part(b.far?dots:round,amber,x,4.15,z,.411,.576,.411,0,true)
    b.bulb(x,4.17,z+.39,0xff963a,3.65)
    b.part(jewel,amber,x,top+.324,z,.505,.505,.505,0,true)
  }

  let prev
  for(let i=-10;i<=10;i++){
    const x=i*.498,h=7.22+.0111*i*i
    const here=[x,h,z]
    if(prev)b.rod(gold,prev,here,.038)
    prev=here
    if(!i){
      b.part(jewel,gold,0,h-.269,z,.592,.592,.592,0,true)
      b.bulb(0,h-.27,z+.179,gold,2.55)
    }else if(Math.abs(i)>1&&i%2===0){
      b.part(flag,sweets[(i/2+variant+6)%4],x,h,z,.719,.68,.77,.089*i,.52)
    }
    if(!b.far)b.part(dots,amber,x,h,z+.04,.078,.086,.073,0,true)
    b.bulb(x,h,z+.102,amber,1.36)
  }
}

export function fair({Block,pine},variant,far){
  const b=new Block(far)
  for(const s of sides){
    const left=s<0,index=variant+(left?0:1)
    b.cube(ice,s*6.9,.123,0,4.84,.37,16)
    b.cube(0xb23249,s*4.53,.142,0,.248,.286,16)
    b.cube(cream,s*4.53,.296,0,.26,.106,16)
    if(!far)for(let k=-7;k<8;k+=2){
      b.cube(ice,s*4.473,.145,k,.146,.266,1)
      b.ball(ice,s*4.95,.28,k,.512,.227+.073*sin(k*7+index),.994)
    }
    for(const k of sides){
      const tone=(index+(k>0?2:0))%4
      house(b,s,k*4,tone)
      const carousel=left===(variant!==1)&&k===(variant===2?1:-1)
      const candy=left===(variant===1)&&k===(variant===0?1:-1)
      tent(b,s,k*4.91,tone,carousel,candy)
    }
    if(left===(variant===0)){
      pine(b,s*6.085,0,1.012,true)
      if(!far){
        parcel(b,mint,s*5.317,.315,1.139,.764)
        parcel(b,cherry,s*5.93,.315,1.635,.54)
      }
    }else cookie(b,s,index)
  }
  lights(b,variant)
  return b.finish()
}
