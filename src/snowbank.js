import * as T from 'three'
import {Part,lit,bright} from './obstacles.js'

// Hard-packed blue snow underneath a soft crest, marked by two short
// plough poles. The visible ridge matches the jumpable collision height.
export function snowbank(){
  const bank=new Part()
  const cap=new T.SphereGeometry(1,48,20,0,Math.PI*2,0,Math.PI/2)
  const p=cap.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=p.getY(i)
    const heap=.77+.071*Math.cos(x*7+.8)+.052*Math.sin(5.3*z+3*x)
    const k=1+.07*Math.sin(7*x+1.6)*Math.cos(6*z)
    p.setXYZ(i,x*1.155*k,h*heap-.014,z*.9*k)
    const f=T.MathUtils.smoothstep(h+.035*Math.sin(15*x),.05,.88)
    colors.push(.21+.79*f,.47+.53*f,1)
  }
  cap.computeVertexNormals()
  const mound=bank.shape(cap,0xffffff,0,0,0,lit)
  mound.paint=colors
  for(const s of [-1,1]){
    const pole=bank.child(.875*s,0,.12)
    pole.rotation.z=-s*.115
    pole.rod(0x5266ae,[0,.14,0],[0,.895,0],.042)
    for(let i=0;i<4;i++)pole.rod(i%2?0xff293c:0xfafeff,[0,.53+.095*i,0],[0,.626+.095*i,0],.048,.048,bright)
    pole.ball(0xffda33,0,.939,0,.128,.128,.128,bright)
    bank.ball(0xe9f9ff,s*.78,.235,.42,.71,.47,.59)
    for(let j=0;j<7;j++){
      const radius=.07+.14*(1+Math.sin(j*6.79+s))
      bank.ball(0xd7efff,s*(.33+j*.144),radius*.25,.86-.026*j*j,radius*1.5,radius,radius*1.32,lit,9)
    }
    const chevron=bank.box(0x0a8fd6,s*.125,.46,.686,.334,.095,.075,.033,bright)
    chevron.rotation.set(-.42,0,-s*.55)
    bank.box(0x00b8ed,s*.126,.276,.835,.332,.095,.078,.034,bright).rotation.z=-s*.55
  }
  return bank.bake()
}

// The template is shared by every drift. Cut a furrow in a private copy
// only after contact and restore the intact mesh when its pool slot is reused.
export function snowTrack(model){
  const parts=[]
  let last=-1,centre=0
  return (age,offset)=>{
    if(offset===undefined){
      if(last>=0)for(const {mesh,source,cut} of parts)if(mesh.geometry===cut)mesh.geometry=source
      last=-1
      return
    }
    if(!parts.length)for(const mesh of model.children){
      if(!mesh.isMesh)continue
      const source=mesh.geometry,cut=source.clone()
      cut.attributes.position.setUsage(T.DynamicDrawUsage)
      parts.push({mesh,source,cut})
    }
    const progress=T.MathUtils.clamp(age/.205,0,1)
    for(const {mesh,source,cut} of parts){
      mesh.geometry=cut
      if(last===progress&&centre===offset)continue
      const a=source.attributes.position,b=cut.attributes.position
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
        // The leading edge moves away from the camera, pushing snow aside.
        const dx=x-offset
        const enter=T.MathUtils.smoothstep(progress+.31*z,.28,.7)
        const channel=enter*(1-T.MathUtils.smoothstep(Math.abs(dx),.28,.78))
        const rim=enter*Math.exp(-((Math.abs(dx)-.73)**2)/.022)
        const marker=Math.abs(x)<.41&&z>.54&&mesh.material===bright
        b.setXYZ(i,x+dx*channel*.44,marker?y-.6*enter:y*(1-.955*channel+.14*rim),z)
      }
      b.needsUpdate=true
      cut.computeVertexNormals()
    }
    last=progress
    centre=offset
  }
}
