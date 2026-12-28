import * as T from 'three'

const {PI, sin, cos} = Math, TAU=2*PI
const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:47,specular:0x493436})
const ruby=0xf31130, white=0xfffcf4, gold=0xffb400, amber=0xe36601, mint=0x09d6ca
let cached

// All profiles share a single draw. Sweep the two peppermint stripes along
// the barrel, without a texture seam where the spiral wraps around.
function geometry(){
  const p=[],n=[],rgb=[],surface=[],idx=[],c=new T.Color()
  function vertex(x,y,z,nx,ny,nz,color,finish=12){
    p.push(x,y,z)
    n.push(nx,ny,nz)
    c.set(color)
    rgb.push(c.r,c.g,c.b)
    surface.push(finish)
  }
  function body(color,profile,finish=12,twist=0,steps=32){
    let ring=0
    const base=p.length/3
    for(const [h,r] of profile){
      const [y0,r0]=profile[Math.max(0,ring-1)]
      const [y1,r1]=profile[Math.min(profile.length-1,ring+1)]
      const len=Math.hypot(y1-y0,r1-r0)
      for(let j=0;j<steps;j++){
        const a=j*TAU/steps+h*twist
        vertex(r*sin(a),h,r*cos(a),sin(a)*(y1-y0)/len,(r0-r1)/len,cos(a)*(y1-y0)/len,color,finish)
        if(ring>0){
          const q=base+ring*steps+j, k=base+ring*steps+(j+1)%steps
          idx.push(q-steps,k-steps,q,q,k-steps,k)
        }
      }
      ring++
    }
  }
  function spiral(color,profile,sweep,start,arc,finish=12){
    const base=p.length/3, parts=9
    for(let i=0;i<profile.length;i++){
      const [y,r]=profile[i]
      for(let j=0;j<=parts;j++){
        const a=start+y*sweep+j*arc/parts
        vertex(r*sin(a),y,r*cos(a),sin(a),-.051,cos(a),color,finish)
        if(i>0&&j>0){
          const q=base+i*(parts+1)+j,k=q-parts-1
          idx.push(k-1,k,q-1,q-1,k,q)
        }
      }
    }
  }
  body(amber,[[0,0],[.001,.042],[.006,.061],[.016,.065],[.038,.064],[.045,.047]],8)
  body(gold,[[.008,.061],[.012,.067],[.026,.067],[.031,.063]],8)
  body(0x06678e,[[.028,.051],[.051,.045],[.328,.043],[.369,.05]],5)
  spiral(mint,Array.from({length:73},(_,j)=>[.044+j*.004,.046]),TAU*20,0,4.84,5)
  body(gold,[[.33,.043],[.336,.057],[.357,.057],[.367,.051]],8)
  body(ruby,[[.353,.046],[.428,.052],[.51,.067],[.688,.092],[.82,.106],[1.171,.112],[1.207,.11],[1.231,.093],[1.245,.061],[1.25,0]])
  body(amber,[[.454,.054],[.46,.06],[.491,.065],[.495,.063]],8)
  body(gold,[[.462,.061],[.467,.062],[.485,.065]],8)
  const striped=Array.from({length:29},(_,j)=>{
    const y=.51+.473*j/28
    const r=y<.688?.067+.025*(y-.51)/.178:y<.82?.092+.014*(y-.688)/.132:.106+.006*(y-.82)/.351
    return [y,r+.002]
  })
  for(const a of [0,PI])spiral(white,striped,13.4,a,1.30)
  body(gold,[[.967,.107],[.972,.112],[.992,.112],[.998,.109]],8)
  body(gold,[[1.166,.109],[1.171,.117],[1.19,.117],[1.198,.109]],8)
  body(white,[[1.208,.108],[1.218,.105],[1.226,.099],[1.231,.094]])
  // Three slightly domed enamel stars on the polished tip.
  for(let j=0;j<3;j++){
    const a=TAU*j/3,base=p.length/3
    vertex(.125*sin(a),1.08,.125*cos(a),sin(a),.12,cos(a),0xffed86,8)
    for(let k=0;k<10;k++){
      const t=k*PI/5,r=k%2?.039:.078,angle=a+sin(t)*r/.113
      vertex(.115*sin(angle),1.08+r*cos(t),.115*cos(angle),sin(angle),.22*cos(t),cos(angle),gold,8)
      idx.push(base,base+1+(k+1)%10,base+1+k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(surface.length*2),2))
  geo.setIndex(idx)
  return geo
}

export function makeBat(){
  cached??=geometry()
  return new T.Mesh(cached,paint)
}
