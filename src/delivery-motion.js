import * as T from 'three'
import {LANE} from './race.js'

const {sin,cos,PI,max,min,exp}=Math
const {clamp,smoothstep,lerp}=T.MathUtils
const pulse=(t,start,peak,finish)=>smoothstep(t,start,peak)*(1-smoothstep(t,peak,finish))
const hop=(t,from,to)=>{
  const u=clamp((t-from)/(to-from),0,1)
  return 4*u*(1-u)
}

// The visor and every expression share this slightly tilted, convex surface.
export const roverFace={
  x:.242,y:.85,z:.89,
  depth(x,y){
    const h=y-this.y
    return this.z-.173*x*x-.14*h*h-.094*h
  }
}

// Two pixel faces sit on the glass, in the local frame of the suspended cab.
// Each whole face is one mesh. Keep its bright core and coloured outer pixels
// in the same buffer so a whole fleet can reuse the same draw resources.
let faces
function pixels(cross){
  const pattern=cross?['##...##','###.###','.#####.','..###..','.#####.','###.###','##...##']:
    ['.###.','.###.','.###.','.###.','..#..','.....','.###.','.###.']
  const positions=[],colors=[]
  const edge=cross?[2.3,.16,.025]:[.012,.48,1.9]
  const core=cross?[2.6,.89,.16]:[.52,2.4,2.6]
  for(const s of [-1,1])for(let row=0;row<pattern.length;row++){
    const line=pattern[row]
    for(let i=0;i<line.length;i++){
      if(line[i]!=='#')continue
      const x=s*roverFace.x+.042*(i-(line.length-1)/2)
      const y=roverFace.y-.041*(row-(pattern.length-1)/2)
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
        const px=x+.0205*a,py=y+.020*b
        positions.push(px,py,roverFace.depth(px,py)+.008)
        colors.push(...(a===b?edge:core))
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}))
}

export function robotDisplay(model){
  if(!faces)faces=[pixels(false),pixels(true)]
  const {cab,eyes,smile,gasp,flag,sensor,axle0,axle1,axle2}=model.userData.rig
  const [alert,dizzy]=faces.map(f=>f.clone())
  alert.visible=dizzy.visible=false
  cab.add(alert,dizzy)
  return reaction=>{
    // animateObstacle resets the normal facial pose. Reset the two properties
    // it doesn't animate as well when the same model re-enters the pool.
    eyes.visible=true
    eyes.position.z=roverFace.z
    alert.visible=dizzy.visible=false
    if(!reaction)return
    const {age:t,bat,dir,reduce}=reaction
    const force=reduce?.18:1
    const shock=smoothstep(t,.01,.065)
    const ring=sin(29*t)*exp(-t*3)*shock*force
    const jump=bat?hop(t,.01,.61):hop(t,.027,.342)
    const land=bat?.61:.342
    const squash=pulse(t,land-.055,land,land+.116)
    // The wheels keep spinning while the sprung body catches up.
    const extra=(bat?15:6)*(1-exp(-6*t))*force
    axle0.rotation.x+=extra
    axle1.rotation.x+=extra
    axle2.rotation.x+=extra
    cab.position.y+=force*(.084*jump-.066*squash+.034*ring)
    // Level the chassis before the rear of the cab compresses on landing.
    cab.rotation.x-=.21*shock*(1-smoothstep(t,land-.16,land))+.12*ring
    cab.rotation.z+=dir*ring*.23
    sensor.rotation.y+=force*dir*(2.45*jump+1.15*ring)
    flag.rotation.z+=force*dir*(.243*jump+.21*sin(t*34)*shock*exp(-1.6*t))
    flag.rotation.y+=force*.61*sin(23*t)*shock
    if(t<.042)return
    eyes.visible=false
    eyes.position.z=roverFace.z-.12
    dizzy.visible=bat
    alert.visible=!bat
    smile.position.z=.845
    gasp.position.z=.91
    gasp.scale.y=.99+.37*jump+.29*ring
  }
}

// Work in runner-relative coordinates once the bike leaves the lane. The
// runner continues at normal speed and the reaction can finish after a loss.
export function moveDelivery(model,o,reaction,restYaw,portrait){
  const {age:t,bat,dir,reduce}=reaction
  const {z,travel}=o.deliveryHit
  const robot=o.kind==='robot',yellow=o.kind==='yellow'
  const force=reduce?.17:1
  const s=1-exp(-6.3*t)
  const fly=bat?hop(t,0,.58):hop(t,0,.42)
  const shift=lerp(bat?2.54:2.16,1.59,portrait)
  const exit=clamp((t-.36)/.56,0,1)
  // A distant strike can reach the robot before the neighbouring bike
  // passes it. Hold the cartwheel between lanes until that bike is clear.
  const gap=robot&&bat&&o.lane?smoothstep(-z,1,3.2)*smoothstep(t,0,.146)*(1-smoothstep(t,.41,.76)):0
  const distance=shift*s+exit*exit*(o.lane?1.06:2.72)-gap*(.95-.66*portrait)
  let x=o.lane*LANE+dir*distance
  let y=0,yaw=restYaw,bank=0,pitch=0
  // At range, take the initial position from the actual bat wave impact.
  // Leave the road at the bottom of the view, never by shrinking in place.
  let depth=lerp(z,-.81,smoothstep(t,0,.435))+t*.46+7.86*exit**3
  const forward=(1-exp(-5*t))
  if(robot){
    const landing=bat?.61:.342
    const rise=hop(t,bat?.01:.027,landing)
    const rebound=hop(t,landing,landing+(bat?.197:.232))
    const spin=smoothstep(t,.047,.56)
    bank=bat&&!reduce?-dir*PI*2*spin:dir*.29*sin(t*19)*rise*force
    bank+=dir*force*.26*rebound
    pitch=-.11*rise*force
    yaw=lerp(restYaw,-.19*dir,s)+.21*dir*rebound*force
    // Roll about the centre of the payload, with enough clearance for the
    // flag, then compress and bounce once on all six tyres.
    x+=.61*sin(bank)
    y=.61*(1-cos(bank))+force*((bat?1.27+.54*gap:.55)*rise+.21*rebound)
    depth-=.34*rise
  }else if(yellow){
    const pop=bat?pulse(t,0,.217,.59):pulse(t,0,.142,.407)
    const kick=bat?pulse(t,.57,.642,.765):pulse(t,.393,.493,.617)
    pitch=force*(bat?-.59*pop+.085*kick:.43*pop-.115*kick)
    yaw=lerp(restYaw,-dir*(bat?.64:.52),forward)+force*dir*.28*kick
    bank=force*dir*(.092*pop-.16*kick)
    // Keep the loaded tyre tangent to the snow during the wheelie/stoppie.
    const anchor=pitch>0?.736:-.70
    y=.384*(1-cos(pitch)*cos(bank))+anchor*sin(pitch)*cos(bank)
    depth-=force*(bat?.11:.32)*pop
  }else{
    const shimmy=sin(t*22.4)*exp(-2.44*t)*smoothstep(t,0,.069)
    if(bat){
      const whirl=smoothstep(t,.115,.584)
      yaw+=dir*((reduce?0:PI*2*whirl)-.39*fly)
      bank=dir*force*(.33*fly+.177*shimmy)
      y=force*(.49*hop(t,.012,.558)+.113*hop(t,.558,.754))
    }else{
      x+=dir*.25*shimmy*force
      yaw+=dir*force*(.79*shimmy-.19*fly)
      bank=-dir*force*(.57*shimmy-.104*fly)
      y=.384*(1-cos(bank))
    }
  }
  if(reduce){
    x=o.lane*LANE+dir*1.1*s
    depth=lerp(z,-.48,s)
  }
  model.position.set(x,y,depth)
  model.rotation.set(pitch,yaw,bank,'YZX')
  model.scale.setScalar(reduce?max(.001,1-smoothstep(t,.26,.56)):1)
  return travel+(bat?1.94:.98)*forward
}
