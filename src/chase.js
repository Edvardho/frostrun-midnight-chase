import {tickSecrets} from './secrets.js'
import {initFeats,tickFeats,featEvent,saveFeats} from './feats.js'
import {Race,track,LANE,TRACK_COUNT,kinds} from './race.js'

import {FORKS,ROADS,addChapters,cityDistance,updateChapters,flipAt} from './chapters.js'

export const CHASE_GOAL=2100
export const RELEASE=.22, IMPACT=.62, ROLL=.90
export const DELIVERY=['blue','yellow','robot','zozo','ww','heap','vanZozo','vanWW','vanVamdex']
export const SNOWBALLS_NEEDED=[5,8]
const BOUNCE=.34
const fleet=['vanZozo','vanWW','vanVamdex']
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const lanes=[-1,0,1]

// Each duel has four different rhythms, independent of lane mirroring.
// The time between rings must cover both the warning and the shot flight.
// Divide the seed before reducing it so the chapters don't dictate the duel.
const duels=[
  [
    [[24,46,68,90,112,134,156], [1,0,-1,0,1,0,-1]],
    [[23,43,66,89,113,133,155], [1,0,1,-1,0,-1,0]],
    [[25,48,69,89,111,135,156], [1,-1,0,-1,0,1,0]],
    [[22,45,69,91,111,133,156], [1,0,-1,0,-1,1,0]]
  ],
  [
    [[24,46,68,90,112,134,156,178,200,222], [1,0,-1,1,0,-1,0,1,-1,0], [1,4,6,9]],
    [[23,44,67,89,111,134,155,178,201,222], [1,-1,0,1,0,1,-1,0,-1,0], [2,3,7,9]],
    [[25,47,68,89,112,133,155,178,199,221], [1,0,1,-1,0,1,-1,0,1,0], [1,4,7,8]],
    [[22,45,66,89,110,133,156,177,199,222], [1,0,-1,0,1,-1,0,-1,1,0], [1,2,6,9]]
  ]
]
function duel(seed,round,start,end,warning){
  const divisor=round===1?37:17
  const pattern=(Math.floor(seed/divisor)+4-Math.floor(42/divisor))%4
  const [offsets,lanes,doubles=[]]=duels[round-1][pattern]
  return {round,start,end,warning,need:SNOWBALLS_NEEDED[round-1],pattern,
    shots:offsets.map(offset=>start+offset),lanes:[...lanes],doubles:[...doubles]}
}

// A wave and its warning use one clock. The next warning never arrives
// before the previous ball has left the crossing.
export function chaseTrack(seed,routes=[]){
  const first=track(seed),second=track((seed+310187)%TRACK_COUNT)
  let state=(seed+1)*143
  const side=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>31)?1:-1
  const path=[],stars=[],hazards=[],pickups=[],waves=[]
  const raids=[
    {start:138,end:224,shots:[169,188,207],warning:1.41},
    {start:556,end:663,shots:[573,592,611,630,649],warning:1.12},
    {start:746,end:855,shots:[776,793,810,827,844],warning:.93}
  ]
  const battles=[duel(seed,1,300,474,1.44),duel(seed,2,904,1145,1.16)]
  const put=(at,lane,kind)=>hazards.push({at,lane,kind,...kinds[kind]})
  let van=seed%3, cargo=seed%6
  function service(at,lane,allowVan=true){
    const deck=['heap','robot','zozo','yellow','ww','blue']
    const index=cargo++%deck.length
    const canPark=lane!==0&&allowVan
    put(at,lane,canPark&&(index===1||index===4)?fleet[van++%3]:deck[index])
  }
  function trail(at,lane,jump=false){
    for(const delta of [-5.2,-2.6,0,2.6]){
      const arc=jump?Math.max(0,1-(delta/(4.7+at*.004))**2):0
      stars.push({at:at+delta,lane,y:.91+arc*1.78})
    }
  }
  function row(at,lane,low){
    path.push({at,lane,jump:!!low})
    trail(at,lane,!!low)
    if(low)put(at,lane,low)
    for(const k of lanes)if(k!==lane)service(at,k)
  }
  function city(source,shift,last){
    for(const segment of source.path){
      const at=segment.at+shift
      if(at>last||shift&&segment.at<150)continue
      const {lane}=segment
      const raid=raids.find(r=>r.shots.includes(at))
      if(raid){
        // Keep a delivery obstacle opposite the ball. No jump is required.
        const prev=path[path.length-1].lane
        const safe=prev===0?(lane||side()):0
        const danger=prev===safe?(safe===0?side():0):prev
        waves.push({at,round:0,lane:safe,danger:[danger],warning:raid.warning})
        service(at,-safe-danger)
        path.push({at,lane:safe,jump:false})
        trail(at,safe)
      }else{
        const group=source.hazards.filter(h=>h.at===segment.at)
        // Keep the familiar opening intact. The first van is parked next
        // to the robot and an uneven parcel pile replaces the stack at 90.
        if(at<=130){
          for(const h of group){
            const kind=at===90&&h.lane===-1?'heap':at===130&&h.lane===1?fleet[van++%3]:h.kind
            put(at,h.lane,kind)
          }
          path.push({...segment,at})
          for(const s of source.stars)if(Math.abs(s.at-segment.at)<6)stars.push({...s,at:s.at+shift})
          continue
        }
        let low=group.find(h=>h.lane===lane)?.kind
        if([150,264,535,706,878].includes(at))low='drift'
        const jump=!!low
        path.push({at,lane,jump})
        trail(at,lane,jump)
        if(low)put(at,lane,low)
        const outside=lanes.filter(l=>l!==lane)
        if(side()<0)outside.reverse()
        let [a,b]=outside
        if(a===0&&[226,497,687,861].includes(at))[a,b]=[b,a]
        if([226,497,687,861].includes(at))put(at,a,fleet[van++%3])
        else service(at,a)
        if(at===516||at===725)put(at,b,'heap')
        else if(at===245||at===554||at===759)put(at,b,'drift')
        else if(at>=480||side()<0)service(at,b,false)
        else put(at,b,'barrier')
      }
    }
    if(shift)for(const at of [535,706]){
      pickups.push({at:at+8,lane:path.find(row=>row.at===at).lane,kind:'magnet'})
    }
    for(const p of source.pickups){
      const at=p.at+shift
      if(at>last||shift&&p.at<150||raids.some(r=>at>=r.start-7&&at<r.end))continue
      pickups.push({...p,at})
    }
    pickups.sort((a,b)=>a.at-b.at)
  }
  function arena(fight){
    const first=side(),hard=fight.round===2
    put(hard?908:302,-first,'heap')
    const sequence=fight.lanes
    let lastLane=0
    fight.shots.forEach((at,i)=>{
      const lane=sequence[i]*first
      const spare=-lastLane-lane
      const danger=[lastLane]
      const double=fight.doubles.includes(i)
      if(double)danger.push(spare)
      // Moving delivery traffic stays out of the pickup lane. During
      // double salvos an unloading van is behind the second boulder.
      if(!hard&&i%3===0)put(at+3,lastLane,'robot')
      else if(double)put(Math.min(at+4,fight.shots[i-1]+26),spare,fleet[van++%3])
      else service(at,spare,Math.abs(spare)===1)
      waves.push({at,lane,danger,round:fight.round,warning:fight.warning})
      path.push({at,lane,jump:false})
      for(let j=0;j<4;j++)stars.push({at:at+4+j*2.08,lane,y:.91})
      lastLane=lane
    })
  }
  for(const s of first.stars)if(s.at<14)stars.push({...s})
  city(first,0,264)
  row(282,0)
  arena(battles[0])
  put(478,side(),'robot')
  city(second,347,879)
  row(895,0)
  arena(battles[1])
  row(1147,0)
  row(1165,side(),'drift')
  row(1183,0)
  for(let i=0;i<4;i++)stars.push({at:1189+i*2.65,lane:0,y:.91})
  return addChapters({seed,goal:CHASE_GOAL,hazards,stars,pickups,path,raids,battles,waves},routes)
}

export class Chase extends Race {
  constructor(emit,seed,checkpoint=null){
    super(emit,chaseTrack(seed,checkpoint?.routes))
    this.routes=FORKS.filter(f=>f.at<=(checkpoint?.d??0)).map((_,i)=>checkpoint?.routes?.[i]||'fair')
    this.throwAt=this.hitAt=this.victoryAt=-10
    this.defeated=0
    this.battle=null
    this.hits=0
    this.shot=null
    this.afterBounce=0
    this.chapter=null
    this.calm=false
    this.clockCount=this.shields=this.clears=0
    this.pushedAt=-10
    this.gateAt=-10
    this.reserve=checkpoint?.reserve??0
    this.ringsLeft=0
    this.checkpoint=checkpoint
    if(checkpoint){
      this.d=checkpoint.d
      this.speed=this.speedAt(this.d)
      this.score=checkpoint.score
      this.streak=checkpoint.streak
      this.bat=checkpoint.bat
      this.defeated=checkpoint.defeated
      this.clears=checkpoint.clears||0
      this.shields=checkpoint.shields||0
      this.clocks.forEach((c,i)=>{
        if(checkpoint.collected&(1<<i)){c.taken=-10;this.clockCount++}
      })
      this.pulses.forEach((pulse,i)=>{
        if(pulse.at<this.d){
          pulse.done=true
          pulse.dodged=!!(checkpoint.dodged&(1<<i))
        }
      })
      for(const s of this.stars)if(s.at<this.d)s.picked=true
      for(const h of this.hazards)if(h.at<this.d)h.passed=true
      for(const p of this.pickups)if(p.at<this.d)p.picked=true
    }
    initFeats(this,checkpoint)
    this.emit=(name,target)=>{
      featEvent(this,name,target)
      if(name==='clear'&&this.clears%4===0)this.reserve++
      emit(name,target)
    }
  }
  savePoint(d){
    const {score,streak,bat,defeated,clears,shields}=this
    const collected=this.clocks.reduce((mask,c,i)=>c.taken==null?mask:mask|(1<<i),0)
    const dodged=this.pulses.reduce((mask,p,i)=>p.dodged?mask|(1<<i):mask,0)
    this.checkpoint={d,routes:[...this.routes],score,streak,bat,defeated,clears,shields,collected,dodged,reserve:this.reserve,feats:saveFeats(this)}
    this.gateAt=this.time
    this.emit('checkpoint',this.checkpoint)
  }
  get stillNeeded(){
    return this.battle?Math.max(0,this.battle.need-this.hits-Number(!!this.shot)):0
  }
  launch(w){
    this.shot=w
    this.throwAt=this.time
    this.emit('throw',w)
  }
  escape(){
    this.done=this.escaped=true
    this.emit('lose')
  }
  // Resolve each missed ring once. Only spend a reserve when even a perfect
  // remainder would fall short. A projectile in flight already counts.
  miss(w){
    w.done=w.missed=true
    this.ringsLeft--
    if(this.stillNeeded<=this.ringsLeft)return
    if(!this.reserve)return this.escape()
    this.reserve--
    const bonus={reserve:true,round:w.round,lane:this.lane,at:this.d}
    this.emit('rescueShot',bonus)
    this.launch(bonus)
  }
  speedAt(d){
    // Leave time for the tutorial and accelerate between the two duels.
    const base=cityDistance(d)
    const sprint=4.85*smooth((base-390)/555)
    const spiral=smooth((d-1470)/42)*(1-smooth((d-1760)/44))
    return 9.55+2.7*smooth((base-65)/225)+sprint-2.32*spiral
  }
  approach(gate){
    const road=ROADS[this.lane+1]
    if(road!==(this.previewRoad||'fair')){
      // Swap only the unplayed section. Preserve live objects, pickup
      // flights and all flags in the prefix, including the last checkpoint.
      const alternative=chaseTrack(this.seed,[...this.routes,road])
      const end=this.chapters[this.routes.length].end+6
      for(const key of ['path','stars','hazards','pickups','clocks','pulses']){
        const rows=this[key]
        const within=x=>x.at>gate.at&&x.at<=end
        const first=rows.findIndex(within)
        if(first>=0)rows.splice(first,rows.filter(within).length,...alternative[key].filter(within))
      }
      this.previewRoad=road
    }
    if(this.d>=gate.at){
      this.routes.push(road)
      this.previewRoad=null
      this.emit('fork',{road,at:gate.at})
    }
  }
  travelFactor(){
    for(const gate of FORKS){
      const gap=gate.at-this.d
      // Pace the turn through the islands. Give all routes the same
      // amount of time, and restore normal timing before the next jump.
      if(gap<14&&gap>-10)return 1-.53*smooth((14-gap)/7)*smooth((gap+10)/8)
    }
    const hit=this.collision
    if(!hit||this.time-hit.time>1){
      const gap=this.secrets?.gates.at(-1)?.at-this.d
      if(gap>0&&gap<7)return 1-.45*smooth((7-gap)/3)*smooth(gap/2)
      const e=this.secrets?.event
      return e?.id==='cart'?1+.09*smooth((this.d-e.start)/12)*smooth((e.end-this.d)/12):1
    }
    const age=this.time-hit.time
    if(hit.reaction==='van')return .13+.87*smooth((age-.045)/.32)
    if(hit.reaction==='drift')return .58+.42*smooth((age-.1)/.32)
    if(hit.reaction==='roll')return .25+.75*smooth((age-.34)/.48)
    return 1
  }
  move(delta){
    if(this.done||(!delta&&this.battle))return
    const hit=this.collision
    if(hit){
      const age=this.time-hit.time
      if(hit.reaction==='van'&&delta){
        // Keep the rebound inside the street. Remember a second swipe
        // through the centre, but never steer back through the same van.
        if(this.lane+delta===hit.lane && this.d<hit.clearAt)return
        if(age<BOUNCE){
          this.afterBounce=delta
          return
        }
      }
      if(!delta&&hit.groundedAt&&age<hit.groundedAt){
        if(age>hit.groundedAt-.38)this.jumpOnRise=true
        return
      }
    }
    super.move(delta)
  }
  target(range){return this.battle?undefined:super.target(range)}
  damage(o){
    if(this.done||this.immune>0)return
    // The street passes through vertical in two short, straight corridors.
    // Both viewing modes get the same protection while lanes realign.
    const flip=flipAt(this.d)
    if(flip>0&&flip<1)return
    if(this.shields){
      this.shields--
      this.recordCollision(o,'guard',.46,o.deliveryHit?.dir)
      this.collision.fatal=false
      this.immune=1.1
      if(o.kind==='zozo'||o.kind==='ww'||o.kind==='heap')o.broken=true
      this.emit('shield',o)
      return
    }
    if(o.kind==='snow'||o.kind==='zozo'||o.kind==='ww'||o.kind==='heap'){
      this.recordCollision(o,'roll',ROLL)
      this.collision.groundedAt=ROLL
      this.y=this.vy=this.buffer=0
      this.jumpOnRise=false
      o.broken=true
      o.hitSound=o.kind==='snow'?'snowHit':'boxHit'
    }else if(o.kind==='drift'){
      this.recordCollision(o,'drift',.92)
      o.hitSound='driftHit'
      o.groove=this.x-o.lane*LANE
    }else if(o.kind.startsWith('van')){
      // Vans are parked in the two outer lanes only. Knock the runner
      // inwards from the actual contact point, even during a late dodge.
      const side=-o.lane
      this.recordCollision(o,'van',.72,side)
      o.hitSound='vanHit'
      this.collision.groundedAt=.53
      this.collision.clearAt=o.at+o.rear
      this.lane=o.lane+side
      this.turnFrom=this.x
      this.turnTime=this.buffer=this.afterBounce=0
      this.turnLength=BOUNCE
      this.turnSpeed=(this.lane*LANE-this.x)*1.62/BOUNCE
    }
    super.damage(o)
    this.immune=o.broken||o.reaction==='van'||o.reaction==='drift'?1.02:.91
  }
  tick(dt){
    if(this.done)return
    const prev=this.d
    if(this.afterBounce&&this.time-this.collision.time>=BOUNCE){
      super.move(this.afterBounce)
      this.afterBounce=0
    }
    if(this.jumpOnRise&&this.time-this.collision.time>=this.collision.groundedAt){
      this.jumpOnRise=false
      super.move(0)
    }
    super.tick(dt)
    tickFeats(this)
    if(this.done)return
    const crosses=at=>prev<at&&this.d>=at
    const gate=FORKS[this.routes.length]
    if(gate&&this.d>=gate.at-12)this.approach(gate)
    updateChapters(this,prev)
    if(this.secrets)tickSecrets(this,prev)
    if(crosses(1))this.emit('theft')
    // Save after an encounter has cleared, never in the middle of a jump.
    for(const d of [76,298,841,1141,1501,2054])if(crosses(d))this.savePoint(d)
    for(const raid of this.raids)if(crosses(raid.start))this.emit('storm')
    if(this.d>this.goal-54){
      const seconds=Math.ceil((this.goal-this.d)/17.1)
      if(seconds!==this.countdown&&seconds<=3){
        this.countdown=seconds
        this.emit('countdown',seconds)
      }
    }
    for(const b of this.battles){
      if(crosses(b.start)){
        this.savePoint(b.start-1)
        this.battle=b
        this.ringsLeft=b.shots.length
        this.hits=0
        this.buffer=0
        this.emit('duel',b)
      }
      if(crosses(b.end)){
        if(this.defeated<b.round){
          return this.escape()
        }
        this.battle=null
        if(b.round===1)this.savePoint(b.end)
      }
    }
    if(this.shot&&this.time-this.throwAt>=IMPACT){
      this.shot=null
      this.hitAt=this.time
      this.hits++
      this.emit('bossHit')
      if(this.hits===this.battle.need){
        this.defeated=this.battle.round
        this.victoryAt=this.time
        this.emit(this.defeated===1?'breakaway':'rescued')
      }
    }
    for(const w of this.waves){
      if(w.done||w.round&&(w.round!==this.battle?.round||w.round<=this.defeated))continue
      const diff=w.at-this.d
      if(diff>this.speed*w.warning)break
      if(!w.warned&&diff>=0){w.warned=true;this.emit('boulder')}
      if(diff>1.12)continue
      if(diff< -1.12){
        if(w.round)this.miss(w)
        else w.done=true
        if(this.done)return
        continue
      }
      if(w.round&&Math.abs(this.x-w.lane*LANE)<1){
        w.done=true
        this.ringsLeft--
        this.launch(w)
      }else{
        const lane=w.danger.find(l=>Math.abs(this.x-l*LANE)<1.07)
        if(lane!==undefined){
          w.done=w.hit=true
          this.damage({kind:'snow',lane})
          if(this.done)return
          if(w.round)this.miss(w)
          if(this.done)return
        }
      }
    }
  }
}
