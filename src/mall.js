import * as T from 'three'

const {PI,sin,cos}=Math
const gold=0xffb52c, pearl=0xffefc6, brass=0xb96128, cherry=0xef1647, navy=0x202261
const mint=0x32ffe1, ice=0xb9f9ff, pine=0x06826f
const shops=[
  [0xe3366c,0x821853,0xff7595,0xffcb74],
  [0x118bbd,0x193978,0x37e7ff,0xa0ffed],
  [0x9b48d2,0x501e8c,0xec6fff,0xffeca7],
  [0x16bd9d,0x035378,0x75fff7,0xffde80]
]
const up=new T.PlaneGeometry(1,1,1,16).rotateX(-PI/2)
const down=new T.PlaneGeometry(1,1,1,16).rotateX(PI/2)
const distantDown=new T.PlaneGeometry(1,1,1,6).rotateX(PI/2)
const pane=new T.PlaneGeometry(1,1,1,4).rotateX(-PI/2)
const disc=new T.CylinderGeometry(1,1,1,20)
const bead=new T.SphereGeometry(1,6,4)
const plush=new T.SphereGeometry(1,14,9)
const goldStar=new T.BufferGeometry()
{
  const vertices=[0,0,.37,0,0,-.37],indices=[]
  for(let i=0;i<10;i++){
    const a=PI*i/5,r=i%2?.46:1,j=i+2,k=(i+1)%10+2
    vertices.push(r*sin(a),r*cos(a),0)
    indices.push(0,k,j,1,j,k)
  }
  goldStar.setIndex(indices)
  goldStar.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  goldStar.computeVertexNormals()
}
const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))

export function mall({Block,box,oval,small,pole,cap,spire},variant,far){
  const b=new Block(far)
  function star(x,y,z,r,tilt=0){
    b.part(goldStar,0xffc22e,x,y,z,r,r,r,tilt,.9)
    b.bulb(x,y,z+.38*r,0xffac20,r*3.1)
  }
  function bauble(x,y,z,r,c){
    b.part(far?bead:oval,c,x,y,z,r,r,r,0,.57)
    if(!far){
      b.part(pole,gold,x,y+r,z,r*.23,r*.24,r*.23,0,.66)
      b.ball(pearl,x-r*.32,y+r*.42,z+r*.817,r*.107,r*.147,r*.05,true)
    }
  }
  function present(x,y,z,l,c,ribbon){
    b.cube(c,x,y+l*.5,z,l,l,l,0,.35)
    b.cube(ribbon,x,y+l*.5,z,l*.19,l*1.04,l*1.036,0,.62)
    if(far)return
    b.cube(c,x,y+l*.905,z,l*1.044,l*.2,l*1.044,0,.47)
    b.cube(ribbon,x,y+l*.5,z,l*1.053,l*1.03,l*.19,0,.61)
    b.cube(ribbon,x,y+l*.95,z,l*.192,l*.148,l*1.051,0,.68)
    for(const s of [-1,1]){
      b.part(oval,ribbon,x+s*.16*l,y+1.12*l,z,l*.189,l*.095,l*.12,s*.45,.45)
    }
    b.ball(gold,x,y+1.077*l,z,.11*l,.11*l,.13*l,.43)
  }

  // The barrel vault is closed even when a city block is still visible beyond
  // the entrance. The long panels bend along with the rest of the track.
  const n=16, glass=far?distantDown:down
  function arch(i){
    const a=PI*(i/n-.5)
    return [7.2*sin(a),7.6+3.46*cos(a)]
  }
  for(let i=0;i<n;i++){
    const [x,y]=arch(i),[u,v]=arch(i+1)
    const w=Math.hypot(u-x,v-y),a=Math.atan2(v-y,u-x)
    const band=Math.min(i,n-1-i)
    const tint=[0x354da3,0x2765ac,0x2682d4,0x209cdb,0x41b8e4,0x23a9e3,0x3278bf,0x35489d][band]
    b.part(glass,tint,(x+u)/2,(y+v)/2,0,w+.012,1,16,a,.87)
    if(!far){
      b.cube(navy,x,y,0,.081,.099,16,a,.35)
      if(i%2===0)b.cube(mint,x,y-.057,0,.042,.032,16,0,true)
    }
    for(const z of (far?[-7.85,0]:[-7.85,-4,0,4])){
      const main=z===0||z===-7.85
      b.cube(main?brass:navy,(x+u)/2,(y+v)/2-.05,z,w+.046,main?.25:.12,main?.27:.12,a,.5)
      if(main)b.cube(pearl,(x+u)/2,(y+v)/2-.18,z,w+.04,.05,.083,a,true)
    }
  }
  // Alternate a chandelier of ornaments, a present and a gold star mobile.
  for(let i=-2;i<=2;i++){
    const x=i*1.85,h=i===0?8.21:Math.abs(i)===1?7.3:8.51,z=i%2?1.32:0
    const ceiling=7.6+3.46*Math.sqrt(1-x*x/(7.2*7.2))
    b.rod(gold,[x,h,z],[x,ceiling,z],.021)
    b.moving('pendant',x,z,i+variant,()=>{
      if(i===0&&variant===1)present(x,h-.76,z,1.37,cherry,gold)
      else if((i===0&&variant===2)||(i!==0&&variant!==2))bauble(x,h,z,i===0?.97:.47,i===0?cherry:shops[variant][2])
      else star(x,h,z,i===0?1.19:.64,i*.17)
    })
    if(!far){
      for(const s of [-1,1])star(x+s*.63,h+.74,z+.21,.146,.24*s)
    }
  }

  function fir(x,z){
    for(let i=0;i<4;i++){
      const r=1-.18*i,y=.94+.457*i
      b.part(i===3?spire:cap,i%2?0x00b18d:pine,x,y,z,r,.89,r,0,.23)
      if(!far)for(let k=0;k<11;k++){
        const a=2*PI*k/11+i*.32,dx=r*.906*sin(a),dz=r*.906*cos(a)
        b.ball([cherry,gold,ice][k%3],x+dx,y-.308,z+dz,.088,.088,.088,.64)
        b.bulb(x+dx,y-.26,z+dz,sin(a)>.5?0xffc45a:0xfff2ae,.48)
      }
    }
    star(x,2.875,z,.32)
  }
  function bear(x,z,side){
    // Yaw the bear toward the oncoming runner.
    const a=-side*.56
    function tuft(c,dx,h,dz,w,hgt=w,d=w,roll=0,lit=0){
      b.part(w>.23?plush:small,c,x+dx*cos(a)+dz*sin(a),h,z+dz*cos(a)-dx*sin(a),
        w,hgt,d,rotation(0,a,roll),lit)
    }
    const fur=0xff9f4b,cream=0xffdf99
    tuft(fur,0,1.25,0,.62,.72,.56)
    tuft(cream,0,1.195,.372,.43,.47,.21)
    for(const s of [-1,1]){
      tuft(fur,.52*s,.837,.409,.328,.38,.35,.23*s)
      tuft(cream,.52*s,.818,.662,.201,.234,.13,.23*s)
      tuft(fur,.595*s,1.473,.095,.257,.465,.26,s*(s===side?.74:-.65))
      tuft(fur,.492*s,2.585,0,.275,.27,.189)
      tuft(cream,.51*s,2.593,.126,.184,.174,.098)
    }
    tuft(fur,0,2.182,0,.718,.653,.592)
    tuft(cream,0,2.046,.473,.389,.262,.241)
    tuft(0x392136,0,2.153,.693,.132,.093,.076,0,.31)
    for(const s of [-1,1]){
      tuft(0x211428,s*.286,2.302,.537,.075,.09,.054)
      tuft(0xffffff,s*.286-.014,2.339,.581,.021,.021,.021,0,true)
      tuft(0xf66c63,s*.44,2.136,.459,.093,.054,.04)
    }
    tuft(cherry,0,1.7,.035,.604,.157,.531,0,.24)
    tuft(cherry,.266,1.476,.53,.129,.367,.09,.27,.24)
    tuft(pearl,.344,1.248,.543,.133,.046,.09,.27)
  }
  function train(x,z){
    const barrel=rotation(PI/2,0,0),wheel=rotation(0,0,PI/2)
    b.cube(navy,x,.846,z,1.412,.327,2.68,0,.24)
    b.cube(cherry,x,1.559,z-.726,1.35,1.317,1.106,0,.37)
    b.cube(0x087bb5,x,2.267,z-.719,1.604,.197,1.371,0,.43)
    b.cube(gold,x,2.16,z-.719,1.466,.067,1.264,0,.56)
    b.part(disc,0x0981cd,x,1.355,z+.47,.52,1.38,.52,barrel,.53)
    for(const dz of [.027,.691,1.138])b.part(disc,gold,x,1.355,z+dz,.537,.092,.537,barrel,.66)
    b.part(disc,navy,x,1.355,z+1.21,.442,.084,.442,barrel,.41)
    star(x,1.35,z+1.268,.356)
    b.part(cap,cherry,x,2.066,z+.673,.308,.666,.308,PI,.36)
    b.part(pole,gold,x,2.39,z+.673,.317,.123,.317,0,.63)
    for(const s of [-1,1]){
      b.cube(ice,x+s*.68,1.77,z-.714,.043,.534,.646,0,.89)
      b.cube(ice,x+s*.396,1.82,z-.171,.328,.474,.039,0,.8)
      for(const dz of [-.854,0,.859]){
        b.part(disc,0xa51444,x+s*.712,.818,z+dz,.349,.16,.349,wheel,.32)
        b.part(disc,gold,x+s*.8,.818,z+dz,.249,.063,.249,wheel,.5)
        b.part(pole,cherry,x+s*.838,.818,z+dz,.131,.05,.131,wheel,.4)
      }
      b.cube(pearl,x+s*.85,.814,z,.051,.081,1.76,0,.47)
    }
    for(let i=0;i<3;i++)b.ball(ice,x,2.64+.167*i,z+.66-i*.29,.14+i*.036,.145,.186,.56)
  }

  // Shop bays span eight metres. Their frames, cases and plinths form a
  // continuous arcade along both sides of the three playable lanes.
  for(const s of [-1,1]){
    const facing=PI*s/2
    const wall=(color,x,y,z,w,d,light=0)=>b.part(d===16?up:pane,color,s*x,y,z,w,1,d,facing,light)
    wall(navy,7.194,3.8,0,7.64,16,.39)
    b.part(up,0xd18ece,5.8*s,.139,0,2.784,1,16,0,.68)
    wall(0x96267c,4.409,.064,0,.16,16,.54)
    wall(pearl,4.405,.112,0,.042,16,true)
    b.part(far?distantDown:down,0x603475,s*5.917,3.681,0,2.568,1,16,0,.61)
    wall(0x381a60,4.622,3.95,0,.55,16,.46)
    wall(gold,4.61,4.217,0,.122,16,.64)
    wall(0xff83c4,4.608,3.72,0,.069,16,true)
    wall(0x3165aa,4.764,4.574,0,.648,16,.52)
    wall(pearl,4.749,4.929,0,.077,16,true)
    if(!far){
      b.part(up,0xe29bc4,s*5.91,4.24,0,2.55,1,16,0,.51)
      wall(mint,4.757,4.8,0,.03,16,true)
      wall(gold,4.419,.121,0,.054,16,.68)
      b.cube(0xffc75c,4.61*s,.142,0,.108,.024,16,0,.68)
      for(let j=0;j<16;j++)b.cube(brass,s*4.74,4.564,j-7.5,.075,.7,.076,0,.55)
    }
    for(let j=0;j<2;j++){
      const z=4-j*8,x=5.722*s
      const type=(variant+j+(s<0?2:0))%4
      const [paint,shadow,light,trim]=shops[type]
      const [upper,shade,neon]=shops[(type+1+variant)%4]
      for(const level of [0,1]){
        const y=level?5.916:1.886
        wall(level?shade:shadow,7.14,y,z,3.413,7.976,.59)
        wall(level?upper:paint,7.08,y,z,2.802,7.57,.79)
        wall(level?neon:light,7.042,y,z,2.256,6.927,.78)
        for(const t of [-1,1]){
          wall(level?neon:trim,7.016,y+t*1.222,z,.089,7.108,true)
          if(!far){
            b.cube(level?shade:shadow,s*6.864,y,z+t*3.474,.374,3.066,.136,0,.33)
            b.cube(pearl,s*6.663,y,z+t*3.474,.041,2.951,.072,0,true)
            b.cube(level?shade:shadow,s*6.954,y,z+t*1.601,.142,2.377,.075,0,.33)
          }
        }
        if(!far){
          // Broad diagonal reflections on the glazed back walls.
          for(const [offset,width] of [[-2.67,.27],[-2.25,.126],[2.52,.47]]){
            b.part(box,level?ice:trim,s*7.002,y,z+offset,.038,2.212,width,rotation(-.28,0,0),.73)
          }
        }
      }
      const column=z-3.63
      b.cube(shadow,s*5.23,1.909,column,.684,3.563,.702,0,.46)
      b.cube(trim,s*4.87,1.909,column,.045,3.359,.179,0,true)
      b.cube(upper,s*5.54,5.95,column,.538,3.507,.578,0,.55)
      b.cube(neon,s*5.26,5.994,column,.064,3.208,.128,0,true)
      if(far){
        wall(trim,4.789,3.38,z,.241,7.109,.69)
        wall(neon,5.282,7.401,z,.114,7.366,true)
        for(let i=0;i<5;i++)star(s*6.427,6.202,z+(i-2)*1.296,i%2?.274:.482,.17*(i-2))
      }else{
        // Enamel shopping bag set into each column.
        b.cube(gold,s*5.23,2.38,column+.373,.44,.456,.067,0,.63)
        b.cube(paint,s*5.23,2.38,column+.412,.358,.381,.036,0,.65)
        for(const t of [-1,1])b.rod(pearl,[s*5.23+t*.107,2.556,column+.39],[s*5.23+t*.107,2.719,column+.39],.022)
        b.rod(pearl,[s*5.23-.12,2.72,column+.39],[s*5.23+.12,2.72,column+.39],.022)
        star(s*5.23,2.39,column+.445,.158)
        for(const h of [.409,3.401,4.444,7.432]){
          b.cube(gold,s*(h<4?5.23:5.54),h,column,.895,.179,.726,0,.56)
        }
        for(const t of [-1,1])b.cube(brass,s*4.871,1.912,column+t*.266,.08,3.384,.078,0,.58)
        b.cube(0x522674,s*5.87,3.507,z,1.903,.294,7.18,0,.24)
        for(let i=0;i<15;i++){
          const tint=i%2?paint:trim
          b.cube(tint,s*5.16,3.396,z+(i-7)*.477,.732,.198,.476,s*.29,.53)
        }
        b.cube(trim,s*4.773,3.265,z,.071,.061,7.109,0,true)
        for(let i=0;i<5;i++){
          const zz=z+(i-2)*1.296
          b.part(pole,pearl,s*6.105,3.647,zz,.165,.099,.165,0,true)
          b.bulb(s*6.105,3.555,zz,trim,1.34)
          star(s*6.427,6.202,zz,i%2?.274:.482,.17*(i-2))
          b.rod(gold,[s*6.427,6.33,zz],[s*6.427,7.46,zz],.018)
        }
        b.cube(upper,6.216*s,7.41,z,1.818,.327,7.444,0,.47)
        b.cube(neon,5.282*s,7.401,z,.083,.086,7.366,0,true)
      }
      b.part(far?pole:disc,shadow,x,.302,z,1.182,.341,1.836,0,.45)
      if(!far){
        b.part(disc,trim,x,.416,z,1.201,.049,1.851,0,true)
        b.part(disc,pearl,x,.484,z,1.179,.055,1.814,0,.56)
      }
      if(far){
        if(type===0)fir(x,z)
        if(type===1){
          b.cube(cherry,x,1.559,z-.726,1.35,1.317,1.106,0,.37)
          b.cube(0x087bb5,x,2.267,z-.719,1.604,.197,1.371,0,.43)
          b.part(pole,0x0981cd,x,1.355,z+.47,.52,1.38,.52,rotation(PI/2,0,0),.53)
        }
        if(type===3){
          present(x,.502,z,1.457,0x9b29be,gold)
          present(x,1.99,z,.739,cherry,gold)
        }
        if(type===2){
          b.ball(0xc16a33,x,1.244,z,.737,.791,.641,.21)
          b.ball(0xe48952,x,2.212,z,.687,.666,.592,.22)
        }
      }else{
        b.ball(0xc7827e,x,.508,z,1.036,.016,type===1?1.586:1.174)
        b.ball(0x9b5566,x,.518,z,.819,.011,type===1?1.413:.883)
        if(type===0)fir(x,z)
        if(type===1)train(x,z)
        if(type===2)bear(x,z,s)
        if(type===3){
          present(x,.502,z,1.457,0x9b29be,gold)
          present(x,.502,z+1.09,.763,cherry,pearl)
          present(x,.502,z-1.11,.644,mint,cherry)
          present(x,1.99,z,.739,cherry,gold)
        }
        for(const t of [-1,1]){
          const xx=s*6.257,zz=z+t*2.39
          b.ball(0x8c4694,xx-.215*s,.14,zz,.811,.012,.563)
          present(xx,.141,zz,.869,t<0?paint:cherry,trim)
          present(xx,1.045,zz,.462,t<0?trim:gold,paint)
          present(xx-s*.759,.141,zz+.154,.498,gold,cherry)
        }
      }

      // Cedar festoons along the balcony. Keep the same light positions
      // between the detailed and distant meshes to avoid flickering.
      for(let i=0;i<24;i++){
        const dz=(i+.5)/24,zz=z-4+8*dz,y=4.263-.49*sin(PI*dz)
        if(far&&i%4===2)b.part(bead,pine,s*4.616,y,zz-.167,.15,.273,.766,0,.21)
        if(!far)b.part(bead,i%3?pine:0x03565d,4.616*s,y,zz,.161,.159+(i%3)*.018,i===0||i===23?.184:.446,0,0)
        if(i%2===0)b.bulb(s*4.448,y+.014,zz,i%4?0xffec96:0xff6354,.716)
        if(!far&&i%3===1)b.ball(i%2?cherry:gold,4.509*s,y-.103,zz,.098,.098,.098,.68)
      }
      star(s*4.72,4.293,column+.47,.318,.13*s)
      b.bulb(s*4.664,3.601,z,trim,1.73)
    }
  }
  return b.finish()
}
