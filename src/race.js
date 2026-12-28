export const GOAL = 600, LANE = 2.65, HEIGHT = 1.94, GRAVITY = 20.4
export const BAT_BEAT=.145, BAT_RANGE=8, PULL=.235, MAGNET_SECONDS=6, CHAIN=20
const hittable = o => o.kind==='blue'||o.kind==='yellow'||o.kind==='robot'
export const kinds = {
  heap:    {width:1.17, depth:.86, height:3, motion:1},
  drift:   {width:1.14, depth:.92, height:.84, motion:1},
  vanZozo: {width:1.19, depth:.78, rear:4.4, height:3, motion:1},
  vanWW:   {width:1.19, depth:.78, rear:4.4, height:3, motion:1},
  vanVamdex:{width:1.19,depth:.78, rear:4.4, height:3, motion:1},
  zozo:    {width:1.13, depth:.78, height:3, motion:1},
  ww:      {width:1.13, depth:.78, height:3, motion:1},
  blue:    {width:.91, depth:1.12, height:3, motion:1.47},
  yellow:  {width:.91, depth:1.12, height:3, motion:1.47},
  barrier: {width:1.21, depth:.40, height:.87, motion:1},
  robot:   {width:.92, depth:.73, height:.90, motion:1.23},
  ice:     {width:1.24, depth:1.68, height:.10, motion:1}
}
const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))

// The race layout gets its own random sequence. Snow, sound and the number
// of frames drawn before pressing Play never affect the course.
export const TRACK_COUNT=1_000_000
export function trackCode(seed){return String(seed).padStart(6,'0')}
export function parseTrack(text){
  const value=text.trim()
  return /^\d{1,6}$/.test(value)?Number(value):null
}
export function freshTrack(except){
  if(except==null)return Math.floor(Math.random()*TRACK_COUNT)
  return (except+1+Math.floor(Math.random()*(TRACK_COUNT-1)))%TRACK_COUNT
}
export function track(seed){
  if(!Number.isInteger(seed)||seed<0||seed>=TRACK_COUNT)throw new RangeError('Invalid track number')
  let state=Math.imul(seed,0x9e3779b1)
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  return {seed,...course(random)}
}

// Encounters are scheduled by the point where paths cross. Moving vehicles
// therefore never eat into another encounter's window, even at full speed.
export function course(random = Math.random) {
  const hazards=[], stars=[], path=[]
  const choose = list => list[Math.floor(random()*list.length)]
  const tall = ['zozo','ww','yellow','blue']
  const low = ['barrier','ice','robot']
  function row(at, lane, left, mid, right) {
    const set = [left,mid,right]
    const jump = !!set[lane+1]
    path.push({at,lane,jump})
    set.forEach((kind,i) => {
      if(kind) hazards.push({at,lane:i-1,kind,...kinds[kind]})
    })
    for(let i=-2; i<=1; i++){
      const delta = i*2.6
      const lift = jump ? Math.max(0,1-(delta/(4.7+at*.005))**2) : 0
      stars.push({at:at+delta,lane,y:.91+lift*1.78})
    }
  }
  ;[4,6.6,9.2,11.8].forEach(at => stars.push({at,lane:0,y:.91}))
  row(23,-1,null,'yellow','zozo')
  row(46,-1,'barrier','ww','barrier')
  row(69,0,'blue',null,'ice')
  row(90,1,'zozo','ww',null)
  row(110,1,'blue','yellow','robot')
  row(130,0,'barrier','ice','zozo')
  let lane=0, jumps=0
  for(let at=150,i=0; at<=576; at+=at>370 ? 17 : 19,i++) {
    // At most one lane change between recommended paths. Every fifth
    // encounter is jumpable across all three lanes.
    const options = [-1,0,1].filter(k=>Math.abs(k-lane)<=1 && (lane!==k || jumps===0))
    const mustJump = i%5===3
    lane = choose(options)
    let jump = mustJump || (jumps===0 && random()<.32)
    jumps = jump ? jumps+1 : 0
    const rowKinds = [-1,0,1].map(n=>n===lane ? (jump ? choose(low) : null) :
      mustJump ? 'barrier' : choose(random()<.18 ? low : tall))
    row(at,lane,...rowKinds)
  }
  for(let at=584;at<599;at+=2.6) stars.push({at,lane:0,y:.91})
  // Bonus items sit between encounters on the lane that just cleared.
  const pickups=[]
  for(let i=0;i<path.length-1;i++){
    const kind=i===0||i===3||i%8===7 ? 'bat' : i===2||i%8===5 ? 'magnet' : null
    if(!kind)continue
    const {at,lane}=path[i]
    pickups.push({at:at+(path[i+1].at-at)*.44,lane,kind})
  }
  return {hazards,stars,path,pickups}
}

export class Race {
  constructor(emit,route=course()){
    Object.assign(this,{pickups:[],goal:GOAL},route,{
      bat:false,batAt:-10,swingAt:-10,swingLow:false,impactAt:-10,pending:null,lastImpact:null,deflections:0,magnet:0,
      emit,collision:null,time:0,d:0,speed:9.55,x:0,lane:0,y:0,vy:0,step:0,
      lean:0,turnFrom:0,turnSpeed:0,turnTime:1,turnLength:.24,velocity:0,landedAt:-1,lives:3,score:0,streak:0,immune:0,buffer:0,slip:0,hit:0,done:false})
  }
  move(delta) {
    if(this.done)return
    if(!delta){this.buffer=.16;return}
    const lane=clamp(this.lane+delta,-1,1)
    if(lane===this.lane)return
    // A Hermite trajectory keeps position and momentum continuous if another
    // swipe arrives mid-turn. A quick reversal brakes in the first few frames.
    this.turnTime=0
    this.turnFrom=this.x
    this.turnSpeed=clamp(this.velocity,-12,12)
    this.turnLength=.091+.148*Math.abs(lane*LANE-this.x)/LANE
    this.lane=lane
    this.emit('lane')
  }
  dive(){
    if(this.done)return
    this.buffer=0
    if(this.y>0 && this.vy>-10){
      this.vy=-10
      this.emit('dive')
    }
  }
  target(range=BAT_RANGE){
    if(!this.bat||this.done||this.immune>0)return
    for(const o of this.hazards){
      if(o.at>this.d+range)break
      const z=(o.at-this.d)*o.motion
      if(o.passed||z < -o.depth||z>range||Math.abs(this.x-o.lane*LANE)>o.width||this.y>=o.height)continue
      return hittable(o)?o:undefined
    }
  }
  // Start the anticipation pose while the player can still dodge or jump.
  windup(){
    const o=this.target()
    if(!o)return
    const until=((o.at-this.d)*o.motion-o.depth)/(this.speed*o.motion)
    if(until<BAT_BEAT)return {age:BAT_BEAT-until,low:o.kind==='robot'}
  }
  strike(){
    const o=this.target()
    if(!o)return false
    const until=((o.at-this.d)*o.motion-o.depth)/(this.speed*o.motion)
    o.manual=true
    // A long-range strike sends a wave from the tip. Intercept the
    // oncoming vehicle at its closing speed, before it reaches the runner.
    const closing=this.speed*o.motion
    const gap=(o.at-this.d)*o.motion-BAT_BEAT*closing-1.72
    o.flight=Math.max(0,gap/(34+closing))
    this.swing(o,clamp(until,0,BAT_BEAT))
    return true
  }
  swing(o,delay){
    this.bat=false
    this.swingAt=this.time+delay-BAT_BEAT
    o.deflectAt=this.swingAt+(o.flight||0)
    this.swingLow=o.kind==='robot'
    o.passed=true
    this.pending=o
    this.emit('swing',o)
    if(!delay)this.impact()
  }
  deliveryImpact(o,bat){
    // Commit at actual physical contact, never at the start of a swing.
    // Send outer-lane traffic inwards to stay in view on portrait screens.
    const dir=o.lane ? -o.lane : Math.sign(-this.x)||(o.kind==='yellow'?-1:1)
    o.deliveryHit={time:this.time,bat,dir,z:bat?o.impactZ:(this.d-o.at)*o.motion,
      travel:(this.d-o.at)*(o.motion-1)}
    o.hitSound=o.kind+(bat?'Smash':'Bump')
  }
  impact(){
    const o=this.pending
    o.impactZ=Math.min(-1,(this.d-o.at)*o.motion)
    this.deliveryImpact(o,true)
    this.impactAt=this.time
    this.lastImpact=o
    if(o.manual)this.magnet=Math.max(this.magnet,.64)
    this.deflections++
    this.pending=null
    this.emit('smash',o)
  }
  recordCollision(o,reaction,duration,side=Math.sign(this.velocity)||o.lane||1){
    o.reaction=reaction
    this.collision={kind:o.kind,reaction,duration,lane:o.lane,time:this.time,d:this.d,x:this.x,
      height:this.y,side,fatal:this.lives===1}
  }
  damage(o){
    if(this.immune>0||this.done)return
    if(o.kind==='ice'){
      this.slip=.84
      this.recordCollision(o,'ice',this.slip)
    }else if(hittable(o)||o.kind==='barrier'){
      // Recoil is opposite the rider or rover's exit. Keep the struck
      // lane and jump physics independent of the animation.
      this.recordCollision(o,o.kind,o.kind==='barrier'?.77:.82,o.deliveryHit?.dir)
      if(o.kind==='barrier')o.hitSound='barrierHit'
    }else if(!o.reaction)this.collision=null
    this.lives--
    this.streak=0
    this.hit=1
    this.immune=1.36
    this.emit(o.kind==='ice'?'slip':'hit',o)
    if(!this.lives){
      if(o.deliveryHit)this.deliveryCrash=true
      this.done=true
      this.emit('lose')
    }
  }
  speedAt(d){return 9.55+5.25*d/this.goal}
  travelFactor(){return 1}
  turnPosition(time){
    const u=Math.min(1,time/this.turnLength)
    return clamp(this.turnFrom+(this.lane*LANE-this.turnFrom)*u*u*(3-2*u)+
      this.turnSpeed*this.turnLength*u*(1-u)*(1-u),-LANE,LANE)
  }
  tick(dt) {
    if(this.done)return
    this.time+=dt
    this.speed=this.speedAt(this.d)
    this.d=Math.min(this.goal,this.d+this.speed*dt*this.travelFactor())
    this.step+=dt*(7.07+this.speed*.46)*(this.y>0?.55:1)
    this.hit=Math.max(0,this.hit-dt*1.9)
    this.slip=Math.max(0,this.slip-dt)
    this.immune=Math.max(0,this.immune-dt)
    this.magnet=Math.max(0,this.magnet-dt)
    if(this.pending&&this.time-this.pending.deflectAt>=BAT_BEAT)this.impact()
    const before=this.x
    this.turnTime+=dt*(this.slip>0?.57:1)
    this.x=this.turnPosition(this.turnTime)
    this.velocity=(this.x-before)/dt
    const bank=clamp(this.velocity/13+(this.lane*LANE-this.x)*.18,-1,1)
    this.lean+=(bank-this.lean)*(1-Math.exp(-dt*20))
    if(this.buffer>0 && this.y===0){
      this.vy=8.9
      this.buffer=0
      this.emit('jump')
    }
    this.buffer=Math.max(0,this.buffer-dt)
    if(this.vy||this.y){
      this.y+=this.vy*dt-GRAVITY*.5*dt*dt
      this.vy-=GRAVITY*dt
      if(this.y<=0){
        this.y=this.vy=0
        this.landedAt=this.time
        this.emit('land')
      }
    }
    for(const p of this.pickups){
      if(p.at>this.d+1.05)break
      if(p.picked||p.at<this.d-.55||Math.abs(this.x-p.lane*LANE)>.97)continue
      p.picked=true
      if(p.kind==='bat'){
        if(this.bat)continue
        this.bat=true
        this.batAt=this.time
      }else this.magnet=MAGNET_SECONDS
      this.emit(p.kind,p)
    }
    for(const o of this.hazards){
      const z=(o.at-this.d)*o.motion
      if(o.at-this.d>40)break
      if(o.passed)continue
      if(z < -(o.rear??o.depth)){o.passed=true;continue}
      const offset=Math.abs(o.lane*LANE-this.x)
      if(!o.rang && o.motion>1.3 && z<19 && offset<1.6){
        o.rang=true
        this.emit('bell')
      }
      if(z>o.depth || offset>o.width || this.y>=o.height)continue
      if(this.bat&&!this.battle&&!this.immune&&hittable(o)){
        this.swing(o,0)
        continue
      }
      o.passed=true
      o.contact=this.time
      if(hittable(o))this.deliveryImpact(o,false)
      this.damage(o)
      if(this.done)return
    }
    for(const s of this.stars){
      if(s.at>this.d+5.8)break
      if(s.picked)continue
      if(s.pullAt==null){
        if(s.at<this.d-.54)continue
        if(this.magnet>0)s.pullAt=this.time
        else if(s.at>this.d+1.12||!s.fork&&(Math.abs(this.x-s.lane*LANE)>=.94||Math.abs(this.y+.97-s.y)>=1.17))continue
      }
      // In-flight stars always complete their flight, even if the effect ends.
      if(s.pullAt!=null&&this.time-s.pullAt<PULL&&this.d<this.goal)continue
      s.picked=true
      this.score++
      this.streak++
      this.emit('coin',s)
      if(this.streak%CHAIN===0&&this.lives<3){
        this.lives++
        this.emit('heal')
      }
    }
    if(this.d===this.goal){this.done=true;this.emit('win')}
  }
}
