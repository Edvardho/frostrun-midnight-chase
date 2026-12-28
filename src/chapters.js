import {intersection} from './split.js'
import {LANE,kinds} from './race.js'

const {sin,PI,abs}=Math
export const CHAPTERS=[
  {id:1,start:300, end:600, name:'Волна'},
  {id:2,start:835, end:1135,name:'Переворот'},
  {id:3,start:1495,end:1795,name:'Спираль'}
]
// The gate, first whole building tile and exit need not coincide.
export const FORKS=[
  {at:282,from:280,to:600},
  {at:816,from:824,to:1128},
  {at:1478,from:1480,to:1784}
]
export const ROADS=['mall','fair','sewer']
export const ROAD_NAMES={mall:'Торговый центр',fair:'Ярмарка',sewer:'Канализация'}
// Steering can highlight a street, but the world stays put until the turn.
export function junction(r){
  const i=FORKS.findIndex(f=>r.d>=f.at-76&&r.d<f.to+18)
  if(i<0||!r.routes)return null
  const gate=FORKS[i],delta=r.d-gate.at
  const chosen=r.routes[i]
  const road=chosen||ROADS[r.lane+1]
  const district=chosen??null
  const path=intersection(delta,chosen?ROADS.indexOf(chosen)-1:0)
  const gold=r.secrets?.gold
  const onBridge=gold&&r.d>=gold.start&&r.d<gold.end
  const indoor=!!chosen&&!onBridge&&delta>=20&&district!=='fair'&&r.d<gate.to
  return {gate,i,delta,road,district,indoor,path}
}
export const FIRST_DUEL=600
export const FINAL_DUEL=1804
const ease=(x,a,b)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
export const flipAt=d=>ease(d,883,915)-ease(d,1051,1083)
export const screenSide=(r)=>!r.calm&&flipAt(r.d)>.5?-1:1

// Reserve one block of street for each distortion. Keep volleys, their
// telegraphs and the original city encounters in the same relative order.
const expanded=at=>at+(at>=300?300:0)+(at>=540?300:0)+(at>=900?300:0)
export function cityDistance(d){
  for(const c of CHAPTERS)d-=Math.max(0,Math.min(300,d-(c.start-300*(c.id-1))))
  return d
}

export function space(r){
  const d=r.d
  const glow=(a,b,c,e)=>ease(d,a,b)*(1-ease(d,c,e))
  // A hint of the ribbon in the first few seconds, before the first raid.
  const teaser=glow(8,37,96,132)
  // Hold the street nearly level through the wind-up. The first
  // visible bend follows the grab and peaks as the arms pull apart.
  const wave=glow(r.calm?302:310,326,565,597)
  const p=flipAt(d)
  const turn=glow(r.calm?836:845,862,1106,1135)
  const twirl=glow(r.calm?1498:1505,1526,1757,1795)
  const fork=junction(r)
  const exit=fork?.gate.to
  const gold=r.secrets?.gold
  const bridge=gold?glow(gold.start,gold.start+16,gold.end-20,gold.end):0
  const ramp=fork?.district==='sewer'?glow(exit-58,exit-27,exit-16,exit+3):0
  const power=Math.max(.56*teaser,wave,turn,twirl,ramp)
  const sway=sin((d-297)*.047)
  const factor=r.calm?.21:1
  const tick=r.calm?0:.043*ease(r.time-r.pushedAt,0,.1)*(1-ease(r.time-r.pushedAt,.1,.51))*(r.pushSide||0)
  return {
    power,twirl,p:r.calm?0:p,
    tilt:r.calm?0:PI*p+tick+.138*wave*sway+.137*twirl*sin(d*.048),
    twist:factor*(teaser*1.16+1.43*sway*wave+turn*(2.18*sin(PI*p)+.49*sin(d*.047))+twirl*(4.88+.77*sin(d*.095))),
    bend:factor*(teaser*3.4+10.3*sway*wave+4.1*turn*sin(d*.053)+twirl*4.5*sin(d*.071)),
    rise:factor*(bridge*3.4+ramp*4.5+teaser*2.35+wave*(4.8+1.83*sin(.078*d))+turn*3.6+twirl*5.87)
  }
}

// Each score has fifteen rows. A pulse always needs a jump, so jump lists
// only the other hurdles. A clock has a free bypass on a neighbouring lane.
// Vary the gap between pulses and give each sequence its own line of stars.
const layouts=[
  [
    {lanes:[0,1,0,-1,-1,0,1,0,0,-1,0,1,1,0,0],clocks:[4,8,13],push:[2,5,10,12],jump:[4,7,13]},
    {lanes:[0,0,1,1,0,-1,0,1,0,0,-1,0,1,1,0],clocks:[5,9,13],push:[2,4,8,11],jump:[1,6,12]},
    {lanes:[0,1,0,0,-1,-1,0,1,1,0,-1,0,1,0,0],clocks:[1,4,10],push:[3,6,9,12],jump:[2,5,11]},
    {lanes:[0,-1,-1,0,1,0,0,1,0,-1,-1,0,1,0,0],clocks:[1,6,10],push:[3,5,8,12],jump:[1,6,13]},
    {lanes:[0,1,0,1,0,-1,0,0,-1,-1,0,1,0,-1,0],clocks:[4,11,13],push:[2,6,8,10],jump:[1,5,12]},
    {lanes:[0,1,1,0,-1,-1,0,0,1,0,-1,0,1,1,0],clocks:[2,8,13],push:[4,6,10,12],jump:[1,5,9]}
  ],
  // Keep the centre clear through both camera rolls (rows 1–3 and 9–11).
  [
    {lanes:[0,0,0,0,1,1,0,-1,0,0,0,0,-1,-1,0],clocks:[0,5,13],push:[],jump:[4,7,13]},
    {lanes:[0,0,0,0,1,0,-1,0,1,0,0,0,1,0,0],clocks:[0,6,12],push:[],jump:[5,8,12]},
    {lanes:[0,0,0,0,0,-1,0,0,1,0,0,0,0,1,0],clocks:[0,8,12],push:[],jump:[4,6,12]},
    {lanes:[0,0,0,0,1,0,0,-1,-1,0,0,0,1,0,0],clocks:[0,4,13],push:[],jump:[5,7,13]}
  ],
  [
    {lanes:[0,1,0,-1,0,1,0,-1,0,1,1,0,-1,0,0],clocks:[4,7,13],push:[2,6,9,12],jump:[1,4,7,11]},
    {lanes:[0,-1,0,1,0,1,0,0,-1,0,1,0,-1,-1,0],clocks:[2,8,12],push:[1,5,7,11],jump:[3,4,9,13]},
    {lanes:[0,1,0,-1,0,-1,-1,0,1,0,-1,0,0,1,0],clocks:[2,5,10],push:[1,4,7,12],jump:[3,6,9,13]},
    {lanes:[0,-1,0,1,0,-1,-1,0,1,0,-1,0,1,0,0],clocks:[2,7,12],push:[1,4,8,11],jump:[2,6,10,12]}
  ]
]
// A daily code advances by 7919 (or drops by 992081 across the wrap).
// Neither change can select yesterday's layout with these strides.
// Keep the reference course 000042 on variants 0, 1 and 3.
const strides=[1,8,13]
const blocked=['yellow','ww','blue','heap','zozo','robot']
const low=['barrier','drift','robot','ice']
const van=['vanZozo','vanVamdex','vanWW']
export function addChapters(route,routes=[]){
  const {hazards,stars,pickups,path,waves,seed}=route
  for(const list of [hazards,stars,pickups,path,waves])for(const x of list)x.at=expanded(x.at)
  for(const event of [...route.raids,...route.battles]){
    event.start=expanded(event.start)
    event.end=expanded(event.end)
    event.shots=event.shots.map(expanded)
  }
  // Three equivalent trails lead into each open gate. A row is worth
  // exactly four stars regardless of the number of last-second swipes.
  FORKS.forEach(({at},i)=>{
    Object.assign(path.find(p=>p.at===at),{fork:i+1,lane:0,jump:false})
    let j=0
    for(const s of stars)if(Math.abs(s.at-at)<6){
      Object.assign(s,{fork:i+1,lane:0,y:.91,at:at-10+2.42*j++})
    }
    for(const p of pickups)if(p.at>at&&p.at<at+10)p.lane=ROADS.indexOf(routes[i]||'fair')-1
  })
  route.hazards=hazards.filter(h=>!FORKS.some(f=>f.at===h.at))
  const pulses=[],clocks=[]
  let state
  function choose(list){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return list[Math.floor(state*list.length/4294967296)]
  }
  const put=(at,lane,kind)=>route.hazards.push({at,lane,kind,...kinds[kind]})
  for(const {id,start} of CHAPTERS){
    const variants=layouts[id-1]
    // Each neighbourhood has an independent random stream. Changing one
    // gate never rerolls the rest of a shared course or the two fights.
    state=(seed^0x62e32b)+Math.imul(id-1,0x9e3779b1)
    const road=routes[id-1]||'fair'
    const shift=road==='mall'?1:road==='sewer'?2:0
    const deck=variants[(Math.floor(seed/strides[id-1])+shift)%variants.length]
    const cargo=road==='mall'?['ww','robot','zozo','heap','yellow']:road==='sewer'?['robot','heap','blue','robot','zozo']:blocked
    const hurdle=road==='mall'?['barrier','robot']:road==='sewer'?['ice','robot','barrier']:low
    // Provide a central landing from either edge. The first row of the
    // second and third approaches belongs to the city generator.
    if(id!==1){
      const swap=path.find(p=>p.at===start).lane
      for(const row of [...path,...stars,...route.hazards]){
        if(Math.abs(row.at-start)>=6)continue
        if(row.lane===swap)row.lane=0
        else if(row.lane===0)row.lane=swap
        if(shift&&row.kind&&(row.kind.startsWith('van')||row.kind==='drift')){
          const kind=row.kind==='drift'?'barrier':'heap'
          delete row.rear
          Object.assign(row,{kind,...kinds[kind]})
        }
      }
    }
    const sign=choose([-1,1])
    const offset=id===1?2:20
    const speed=[12.25,12.95,14.7][id-1]
    deck.lanes.forEach((value,i)=>{
      const lane=value*sign,at=start+offset+20*i
      const clock=deck.clocks.includes(i)
      const push=deck.push.includes(i)
      const jump=push||deck.jump.includes(i)
      const rotating=id===2&&[1,2,3,9,10,11].includes(i)
      path.push({at,lane,jump})
      for(const delta of [-5.2,-2.6,0,2.6]){
        const arc=jump?Math.max(0,1-(delta/(speed*.44))**2):0
        stars.push({at:at+delta,lane,y:.91+arc*1.78})
      }
      const side=lane?-lane:choose([-1,1])
      if(push){
        pulses.push({at,side,warning:1.75,chapter:id})
        // Crossing on foot leads onto an occupied lane. There is still
        // time to steer out, even with no bat or shield.
        put(at,lane===0?-side:-lane,choose(cargo))
        put(at+8,lane+side,choose(shift?cargo:['blue','robot','ww']))
      }else{
        if(jump)put(at,lane,choose(hurdle))
        const outside=lane?[-lane,0]:[sign,-sign]
        put(at,outside[0],rotating?'heap':!shift&&i%4===0&&!clock?choose(van):choose(cargo))
        if(!rotating&&!clock)put(at,outside[1],choose(cargo))
      }
      if(clock)clocks.push({at:at+5,lane,chapter:id})
      if(i===3&&id!==2)pickups.push({at:at+6.8,lane,kind:'bat'})
      if(i===7&&id!==3)pickups.push({at:at+6.8,lane,kind:'magnet'})
    })
  }
  for(const list of [route.hazards,stars,pickups,path])list.sort((a,b)=>a.at-b.at)
  return {...route,chapters:CHAPTERS,clocks,pulses}
}

export function updateChapters(r,prev){
  const crosses=at=>prev<at&&r.d>=at
  const current=CHAPTERS.find(c=>r.d>=c.start&&r.d<c.end)||null
  if(current!==r.chapter){
    r.chapter=current
    if(current)r.emit('chapter',current)
  }
  // Match the mechanical catch to the exact frame the claws grip
  // the city, even on a restart inside the wind-up.
  if(!r.calm&&current&&crosses(current.start+12))r.emit('grip',current)
  if(!r.calm&&(crosses(878)||crosses(1046)))r.emit('flip',{returning:r.d>1000})
  for(const pulse of r.pulses){
    if(pulse.done||pulse.at<prev)continue
    const remaining=(pulse.at-r.d)/r.speed
    if(remaining>pulse.warning)break
    if(!pulse.warned){
      pulse.warned=true
      r.emit('pulseWarn',pulse)
    }
    if(remaining>0)break
    pulse.done=true
    pulse.dodged=r.y>.14
    if(pulse.dodged)r.clears++
    else{
      r.pushedAt=r.time
      r.pushSide=pulse.side
      r.move(pulse.side)
    }
    r.emit(pulse.dodged?'clear':'push',pulse)
  }
  for(const c of r.clocks){
    if(c.taken!=null||r.d>c.at+.85)continue
    if(r.d<c.at-1)break
    if(abs(r.x-c.lane*LANE)>1.12)continue
    c.taken=r.time
    r.clockCount++
    r.clockFlight=c
    if(r.clockCount%3===0)r.shields++
    r.emit('clock',c)
  }
  if(r.clockFlight&&r.time-r.clockFlight.taken>=.41){
    r.emit('clockHit',r.clockFlight)
    r.clockFlight=null
  }
}
