// A 16 m bridge segment. The balustrade and the hanging stars follow
// the same displacement as the running surface on all three chapters.
const sun=0xffb119, cream=0xffedac,berry=0xdd184b,violet=0x55268a,night=0x301855
const mint=0x04c8ae,white=0xfff3ef
export function gilded({Block,spire,cap},variant,far){
  const b=new Block(far)
  for(const s of [-1,1]){
    const x=4.83*s
    b.cube(night,x,-.41,0,.98,1.05,16)
    for(const y of [.13,1.15])b.cube(sun,x,y,0,.83,.16,16)
    b.cube(cream,x,1.251,0,.65,.064,16,0,1.36)
    for(let i=0;i<8;i++){
      const z=2*i-7
      b.tube(violet,x,.64,z,.171,1.15)
      if(!far){
        b.ball(sun,x,.624,z,.263,.236,.263)
        for(const d of [-1,1])b.rod(sun,[x,.16,z+d*.05],[x,1.09,z+d*.81],.062)
        b.ball(cream,x,1.39,z,.149,.17,.149,true)
        b.bulb(x,1.45,z+.05,cream,1.16)
      }
    }
    const hue=[mint,berry,0x754fe1][(variant+(s+1)/2)%3]
    b.tube(berry,x,4.22,0,.19,7.61)
    for(let j=0;j<12;j++)b.tube(j%3?white:sun,x,1.43+j*.57,0,.208,.266)
    b.ball(sun,x,8,0,.34)
    for(let j=0;j<2;j++){
      const z=j?3:-4,xx=x+s*(j?1.49:2.08),y=j?2.36:4.45
      const size=j?1.72:2.46
      b.cube(j?hue:berry,xx,y,z,size,size*.87,size)
      b.cube(sun,xx,y,z,size+.08,size*.19,size+.08)
      b.cube(cream,xx,y,z,.22*size,size*.91,size+.1,0,1.13)
      b.cube(cream,xx,y,z,size+.11,size*.91,.22*size,0,1.13)
      for(const d of [-1,1])b.ball(sun,xx+d*size*.188,y+size*.51,z,size*.231,size*.14,size*.152)
      b.bulb(xx,y+size*.47,z+.31,sun,2.38)
    }
    const tower=s*(10.3+variant),h=7.1+variant*1.77
    b.tube(violet,tower,h/2-2,0,1.98,h+4)
    b.part(cap,sun,tower,h-.43,0,2.32,1,2.32)
    b.part(spire,hue,tower,h+2,0,2.24,4.3,2.24)
    b.ball(cream,tower,h+4.15,0,.38,.45,.38,true)
    for(let j=0;j<3;j++)b.ball(cream,tower-s*1.43,h-1.6-j*2,1.38,.36,.68,.39,true)
  }
  let prev
  for(let i=-9;i<=9;i++){
    const x=4.83*i/9,y=6.67+1.31*(i/9)**2
    if(prev)b.rod(sun,prev,[x,y,0],.04)
    prev=[x,y,0]
    if(i%3===0){
      b.moving('pendant',x,0,i+variant,()=>{
        b.rod(cream,[x,y,0],[x,y-.45,0],.022)
        for(let j=0;j<3;j++)b.cube(j?sun:cream,x,y-.56,0,.13,.68,.116,j*Math.PI/3,1.28)
      })
      b.bulb(x,y-.56,.1,sun,1.83)
    }else b.ball(cream,x,y,0,.083,.11,.08,true)
  }
  return b.finish()
}
