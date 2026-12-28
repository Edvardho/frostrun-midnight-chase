import {Race,kinds,LANE} from '../src/race.js'

export const goal=360
const {PI,sin,cos}=Math
export function ease(x,a,b){
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
export const flip=d=>ease(d,111,135)-ease(d,204,228)
export const chapter=d=>d<106?0:d<228?1:2
// A left swipe is always screen-left. Nothing blocks the road while it
// passes through vertical. The alternate mode keeps the horizon fixed.
export const direction=(d,calm)=>!calm&&flip(d)>.5?-1:1

export function space(r){
  const {d,calm,preview}=r
  const p=flip(d)
  const finale=1-ease(d,310,337)
  const twirl=ease(d,225,249)*finale
  const wave=1-ease(d,89,109)
  const arc=preview?.96:sin(d*.074-1.6)
  const sway=wave*arc
  const tilt=calm?0:PI*p+.13*sway+.17*twirl*sin(d*.073)
  // Geometry at the runner is always flat. The bend travels towards the
  // player, breaking on the street like a wave of wrapping ribbon.
  const power=calm?.22:1
  const twist=power*(preview?3.8:1.04*sway+2.6*sin(PI*p)+twirl*(4.75+.68*sin(d*.127)))
  const bend=power*(preview?5.4:10*sway+4.1*p*cos(d*.076)+twirl*sin(d*.113)*4.2)
  const rise=power*(preview?6:wave*(5+sin(d*.075)*2)+p*3+twirl*5.7)
  return {tilt,twist,bend,rise,p,twirl}
}

export class Loop extends Race {
  constructor(emit,calm=false){
    const hazards=[],stars=[]
    const row=(at,...items)=>items.forEach((kind,i)=>{
      if(kind)hazards.push({at,lane:i-1,kind,...kinds[kind]})
    })
    const ribbon=(from,to,lane,jump=0)=>{
      for(let at=from;at<=to;at+=3){
        const lift=jump?Math.max(0,1-((at-jump)/4.3)**2):0
        stars.push({at,lane,y:.91+lift*1.76})
      }
    }
    // The arrows in the first two waves sweep the player onto the next
    // path. Anticipate by moving over one lane, or jump the wave itself.
    row(20,'blue',null,'ww')
    row(51,'zozo',null,'yellow')
    row(66,null,'robot','vanWW')
    row(90,null,'zozo','blue')
    ribbon(4,22,0);ribbon(32,53,0,43);ribbon(59,73,-1)
    ribbon(79,88,-1,82);ribbon(99,109,0)
    // Empty transition, then the first inverted choice in the centre.
    row(155,'ww',null,'robot')
    row(171,'yellow','zozo',null)
    row(194,null,'blue','barrier')
    ribbon(138,156,0);ribbon(162,177,1);ribbon(188,200,1,194)
    // The street winds around the player. Keep usable silhouettes in
    // the near field and drop back onto a straight street at the finish.
    row(245,'vanZozo',null,'yellow')
    row(269,'ice','ww',null)
    row(287,'robot',null,'blue')
    row(307,null,'yellow','ww')
    row(339,'blue',null,'robot')
    ribbon(230,245,0);ribbon(250,271,1,260);ribbon(276,291,0)
    ribbon(296,302,-1,299);ribbon(318,354,0)
    super(emit,{goal,stars,hazards})
    this.calm=calm
    this.waves=[{at:43,side:1},{at:82,side:1},{at:260,side:-1},{at:299,side:1}]
    this.clocks=[{at:94,lane:-1},{at:182,lane:1},{at:311,lane:-1}]
    this.keys=0
    this.bumps=0
    this.jumps=0
    this.strikeAt=-10
    this.lastWave=-10
  }
  speedAt(){return 10}
  steer(input){this.move(direction(this.d,this.calm)*input)}
  // This is a practice loop: everyone gets to try the third attack.
  damage(o){
    if(this.immune>0||this.done)return
    this.bumps++
    super.damage(o)
    this.lives=3
  }
  tick(dt){
    if(this.done)return
    super.tick(dt)
    for(const wave of this.waves){
      if(wave.done)continue
      if(!wave.warning&&this.d>=wave.at-19){
        wave.warning=true
        this.emit('storm')
      }
      if(this.d<wave.at)continue
      wave.done=true
      wave.dodged=this.y>.14
      this.lastWave=this.time
      if(wave.dodged)this.jumps++
      else this.move(wave.side)
      this.emit(wave.dodged?'clear':'push',wave)
    }
    for(const c of this.clocks){
      if(c.taken||this.d<c.at-1||this.d>c.at+.85)continue
      if(Math.abs(this.x-c.lane*LANE)>1.12)continue
      c.taken=this.time
      this.keys++
      this.strikeAt=this.time+.41
      this.emit('clock',c)
    }
    if(this.time>=this.strikeAt&&this.strikeAt>0){
      this.emit('bossHit')
      this.strikeAt=-10
    }
  }
}
