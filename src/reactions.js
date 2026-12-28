import {MathUtils} from 'three'

const {smoothstep,clamp}=MathUtils
const beat=(t,a,b,c)=>smoothstep(t,a,b)*(1-smoothstep(t,b,c))
function hop(t,a,b){
  const u=clamp((t-a)/(b-a),0,1)
  return 4*u*(1-u)
}

// The root and the rig sample the same contact. Offsets here are cosmetic.
// No second clock, tween, steering lock or synthetic jump in the race.
export function recoil(kind,age,dir,end,fatal,reduce){
  if(age<0||(!fatal&&age>=end))return null
  const t=Math.min(age,end)
  const settle=smoothstep(t,end-.22,end)
  const weight=smoothstep(t,0,.079)*(fatal?1:1-settle)
  const p={kind,dir,t,weight,down:fatal?settle:0,spin:0,lift:0,z:0,yaw:0,nod:0,shift:0}
  const hit=beat(t,0,.103,.31)
  if(kind==='robot'){
    // Both shins hit the low shell. Knees go up first, then the mittens.
    const tuck=beat(t,.04,.224,.492), land=beat(t,.367,.492,.685)
    p.tuck=tuck
    p.land=land
    p.lift=.49*hop(t,.043,.47)
    p.z=.33*beat(t,0,.21,.617)
    p.yaw=-dir*.69*beat(t,.021,.275,.674)
    p.pelvis=.635-.108*hit-.207*land
    p.bend=-.17-.61*hit+.59*tuck-.7*land
    p.bank=dir*(.37*tuck-.29*land)
    p.twist=dir*(.22*hit-.41*tuck+.15*land)
    p.nod=-.25*hit+.23*land
    p.gasp=tuck
    p.squint=Math.max(hit,.92*land)
  }else if(kind==='barrier'){
    // Hook one boot, pitch over the rail, catch the weight on the
    // opposite foot and straighten in two steps.
    const trip=beat(t,0,.22,.48), catchStep=beat(t,.28,.435,.657)
    p.trip=trip
    p.catchStep=catchStep
    p.lift=.143*hop(t,.005,.268)
    p.z=-.36*trip+.127*catchStep
    p.yaw=dir*(.49*trip-.34*catchStep)
    p.pelvis=.623+.054*trip-.185*catchStep
    p.bend=-.25-1.08*trip+.39*catchStep
    p.twist=dir*(-.36*trip+.56*catchStep)
    p.bank=dir*(.43*trip-.394*catchStep)
    p.nod=-.26*trip
    p.gasp=catchStep
    p.squint=trip
  }else if(kind==='yellow'){
    // Glancing shoulder check. Pivot on one skate, glance after the
    // rider, then snap back past centre before facing the road again.
    const pivot=beat(t,.024,.285,.593), plant=beat(t,.416,.57,.772)
    p.pivot=pivot
    p.plant=plant
    p.lift=.236*hop(t,.04,.405)
    p.z=.32*beat(t,0,.18,.51)
    p.yaw=dir*(-1.97*pivot+.384*plant)
    p.pelvis=.642-.116*hit-.163*plant
    p.bend=-.138+.51*hit-.505*plant
    p.twist=dir*(.46*hit-.51*pivot+.34*plant)
    p.bank=dir*(.66*hit-.381*pivot+.442*plant)
    p.nod=.16*pivot
    p.squint=hit
    p.gasp=.96*pivot
  }else if(kind==='blue'){
    // A frontal bump: palms out, rock back on the heels, windmill and
    // stamp the other foot down. No spin like the yellow courier's.
    const rock=beat(t,.021,.17,.398), step=beat(t,.216,.393,.582)
    const stamp=beat(t,.427,.553,.731)
    p.rock=rock
    p.step=step
    p.stamp=stamp
    p.z=.255*beat(t,0,.142,.562)
    p.yaw=dir*(.71*rock-.8*step+.29*stamp)
    p.pelvis=.65-.138*rock-.109*stamp
    p.bend=-.12+.635*rock-.57*step
    p.bank=dir*(.49*rock-.62*step+.342*stamp)
    p.twist=dir*(.27*rock-.49*step)
    p.nod=-.29*rock
    p.gasp=.89*step
    p.squint=.96*rock+.52*stamp
  }else if(kind==='gust'){
    // The feet skid out with the wave. Keep the shoulders behind,
    // overshoot the new lane, then tuck the elbows back in.
    const sail=beat(t,0,.15,.365), plant=beat(t,.177,.328,.557)
    p.sail=sail
    p.plant=plant
    p.shift=dir*(-.15*sail+.093*plant)
    p.yaw=dir*(.61*sail-.284*plant)
    p.lift=.146*hop(t,.023,.264)
    p.pelvis=.66-.158*plant
    p.bend=-.23+.216*sail-.254*plant
    p.bank=dir*(.746*sail-.493*plant)
    p.twist=dir*(.437*sail-.234*plant)
    p.gasp=sail
    p.squint=.69*plant
  }else if(kind==='guard'){
    p.block=beat(t,0,.123,.394)
    p.pelvis=.65-.111*p.block
    p.bend=-.247-.19*p.block
    p.bank=dir*.13*p.block
    p.twist=-dir*.38*p.block
    p.gasp=0
    p.squint=.69*p.block
  }else return null
  // Keep the readable brace, with feet on the ground, for reduced motion.
  if(reduce){
    p.lift=p.z=p.shift=p.yaw=0
    p.weight*=.37+.63*p.down
  }
  return p
}

// Angles of the upper arm, elbow flexion and wrist angle. Negative X
// sweeps a mitten behind the runner. Z is mirrored at the shoulder.
export function reachForBalance(p,side){
  const lead=p.dir*side
  switch(p.kind){
    case 'barrier':
      return [1.01-.99*p.trip+lead*.86*p.catchStep,-.26,.57+.384*p.trip+.61*p.catchStep,
        .8-.59*p.trip,.11*lead]
    case 'robot':
      return [.81-1.22*p.tuck+.71*p.land,-.18,.754+(1.71+lead*.26)*p.tuck-.43*p.land,
        .64-.26*p.tuck+.41*p.land,.35*p.tuck-.42*p.land]
    case 'yellow':
      return [.29+lead*(1.22*p.pivot-.46*p.plant),-.26,1.04+(.35-lead*.66)*p.pivot,
        .552+.48*p.plant,.15*lead]
    case 'blue':
      return [.61+.94*p.rock+lead*1.12*p.step,-.12,.53+(1.3+lead*.55)*p.step+.48*p.stamp,
        .62-.55*p.rock+.21*p.stamp,-.36*p.rock]
    case 'gust':
      return [.37-lead*.76*p.sail,-.16,.83+(.9-.69*lead)*p.sail-.33*p.plant,.49+.44*p.plant,.27*p.sail]
    case 'guard':
      return [1.28+.21*p.block,-.1,.69-.48*p.block,.77,-.94*p.block]
  }
}

// Ankle targets before the normal two-bone IK solve. Keep at least one
// boot planted on the catch, even when reaching the last heart.
export function stumbleStep(p,lead){
  switch(p.kind){
    case 'robot':
      return [lead?-.34*p.tuck:.29*p.tuck,(lead?.52:-1.07)*p.tuck,.18+(lead?.39:.304)*p.tuck,.15+.32*p.tuck]
    case 'barrier':
      return [lead?.394*p.trip-.248*p.catchStep:-.28*p.trip+.22*p.catchStep,
        lead?-1.35*p.trip:-.82*p.catchStep,.179+(lead?.428*p.trip:.258*p.catchStep),.117]
    case 'yellow':
      return [lead?-.17:.354*p.pivot,lead?0:-1.29*p.pivot,.18+(lead?.06:.365)*p.pivot,.145+.416*p.pivot]
    case 'blue': {
      const knee=lead?p.rock:p.step
      return [-.317*knee+.074,lead?.62*knee:-1.21*knee,.18+.31*knee,.098+.24*knee]
    }
    case 'gust':
      return [lead?-.218:.294*p.sail,lead?0:-.91*p.sail,.178+(lead?.058:.327)*p.sail,.166+.396*p.sail]
    case 'guard':
      return [lead?-.197:.217,0,.179,.172]
  }
}
