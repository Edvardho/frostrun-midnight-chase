// Run from FrostRun with "node test/tempo.mjs". Game time excludes menus,
// the greeting and the finish scene. The controller knows the marked path.
// An input count describes that strategy, not the minimum required for a win.
import assert from 'node:assert/strict'
import {Chase, chaseTrack} from '../src/chase.js'
import {dayTrack} from '../src/chase-ui.js'
import {CHAPTERS,screenSide} from '../src/chapters.js'

const hz=120
const dt=1/hz
const boundaries=[0,138,300,600,774,835,1135,1495,1795,1804,2045,2100]
const round=n=>+n.toFixed(3)
function simulate(seed, control='full',checkpoint=null){
  const events=[],inputs=[],splits=[0]
  let finalCheckpoint
  const r=new Chase((name,o)=>{
    if(name==='checkpoint'&&o.d===1803)finalCheckpoint={...o}
    if(!['coin','land','bell','lane'].includes(name)) events.push({name,kind:o?.kind,at:round(r.d),s:round(r.time)})
  },seed,checkpoint)
  // Change only the controller's targets. The course and the hit tests are unmodified.
  const plan=r.path.map(p=>({...p}))
  if(control==='missThree'){
    // Keep the 010 controller's centre / first side / first side sequence
    // whenever it misses all three rings. Adapt if a new pattern would catch one.
    const opening=r.battles[1].shots.slice(0,3).map(at=>plan.find(p=>p.at===at))
    const side=opening[0].lane||1
    for(const [j,row] of opening.entries()){
      const desired=j===0?0:side
      row.lane=desired!==row.lane?desired:desired===0?side:0
    }
  }
  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false,lastTurn=-1
  // Space turns by at least 0.18 s, even when crossing two lanes.
  while(!r.done && r.time<200){
    const row=plan[i]
    if(row&&control!=='idle'&&!(control==='handsOff'&&r.defeated===2)){
      const gap=row.at-r.d
      // On the high-score replay wait until 280 ms before a boulder
      // enters the collision window, only when one move remains.
      const late=control==='late'&&Math.abs(row.lane-r.lane)===1&&r.battle?.round>r.defeated
      if(gap<=(late?r.speed*.28+1.12:10)&&row.lane!==r.lane&&r.time-lastTurn>=.18){
        const side=Math.sign(row.lane-r.lane)
        inputs.push({at:r.d,s:r.time,key:side*screenSide(r)<0?'L':'R'})
        r.move(side)
        lastTurn=r.time
      }
      if(!jumped&&row.jump&&gap/r.speed<=.43){
        inputs.push({at:r.d,s:r.time,key:'J'})
        r.move(0)
        jumped=true
      }
      if(gap<=0){i++;jumped=false}
    }
    r.tick(dt)
    while(splits.length<boundaries.length&&r.d>=boundaries[splits.length])splits.push(r.time)
  }
  assert(r.done)
  return {r,events,inputs,splits,finalCheckpoint}
}
const seed=957273
const {r,events,inputs,splits}=simulate(seed)
assert.deepEqual([r.d,r.lives,r.score,r.clockCount,r.clears],[2100,3,416,9,8])
const segments=boundaries.slice(1).map((end,i)=>{
  const start=boundaries[i],seconds=splits[i+1]-splits[i]
  const cmds=inputs.filter(a=>a.at>=start&&a.at<end)
  const jumps=cmds.filter(a=>a.key==='J').length
  return {start,end,t:round(splits[i]),seconds:round(seconds),lateral:cmds.length-jumps,jumps,
    per10s:round(cmds.length*10/seconds)}
})
const gaps=inputs.slice(1).map((a,i)=>({from:Math.floor(inputs[i].at),to:Math.floor(a.at),seconds:round(a.s-inputs[i].s)}))
  .sort((a,b)=>b.seconds-a.seconds).slice(0,6)
const idle=simulate(seed,'idle')
const resumed=simulate(seed,'idle',idle.r.checkpoint)
const nextHit=resumed.events.find(e=>e.name==='hit')
const miss=simulate(seed,'missThree')
const stopped=simulate(seed,'handsOff')
const late=simulate(seed,'late')
const totals=({r,events})=>({metres:round(r.d),lives:r.lives,stars:r.score,points:r.feats?.points,clocks:r.clockCount,waves:r.clears,
  chains:r.feats?.chains,near:r.feats?.near,finishBonus:r.feats?.perfectFinish,
  batHits:events.filter(e=>e.name==='smash').length,heartsRestored:events.filter(e=>e.name==='heal').length,
  hits:events.filter(e=>['hit','slip'].includes(e.name)).length,shieldsUsed:events.filter(e=>e.name==='shield').length})
function openingLoss(run){
  const {r,events}=run
  const arena=r.battles[1],until=arena.shots[2]+1.12
  // Time after the third pickup window has fully closed. A reserve makes
  // recovery possible, so a rescued win has no unwinnable interval.
  const lockedSeconds=r.escaped?Math.max(0,Math.min(r.d,arena.end)-until)/r.speedAt(until):0
  return {...totals(run),hitsOnBoss:r.hits,escaped:!!r.escaped,lockedSeconds:round(lockedSeconds),
    reserveShots:events.filter(e=>e.name==='rescueShot'&&e.at>=arena.start).length}
}
function controlReserve(run,code,reserve){
  // Isolate only the ammunition rule. Reuse an actual checkpoint with
  // 3 shields so loss of all hearts cannot mask an impossible fight.
  const cp=run.finalCheckpoint
  assert.equal(cp?.shields,3)
  return openingLoss(simulate(code,'missThree',{...cp,clears:4*reserve,dodged:reserve?15:0,reserve}))
}

// Use the same input frames on every Wave starting at 295 m. Only the
// horizontal direction may change. The replay has no access to the route.
function wave(seed,recording,mirror=1){
  const r=new Chase(()=>{},seed,{d:295,defeated:0,score:0,streak:0,bat:false})
  const tape=[]
  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false
  for(let f=0;r.d<599&&!r.done;f++){
    if(recording){
      for(const [frame,action] of recording)if(frame===f)r.move(action*mirror)
    }else{
      const row=r.path[i],gap=row.at-r.d
      if(gap<=10&&row.lane!==r.lane){
        const m=Math.sign(row.lane-r.lane);tape.push([f,m]);r.move(m)
      }
      if(!jumped&&row.jump&&gap/r.speed<=.43){tape.push([f,0]);r.move(0);jumped=true}
      if(gap<=0){i++;jumped=false}
    }
    r.tick(1/90)
  }
  return {tape,perfect:r.d>=599&&r.score===60&&r.clockCount===3&&r.clears===4&&r.lives===3}
}
const days=Array.from({length:365},(_,i)=>dayTrack(new Date(2026,11,27+i,12)).seed)
const finals={runs:64,coastWins:0,heartsLostCoasting:0,missThreeEscapes:0,missThreeNoHeartLoss:0,
  rescueWins:0,singleReserveWins:0,noReserveEscapes:0,maxLockedSeconds:0}
for(const d of days.slice(0,finals.runs)){
  const won=simulate(d,'handsOff').r
  if(won.d===won.goal)finals.coastWins++
  finals.heartsLostCoasting+=3-won.lives
  const run=simulate(d,'missThree')
  const outcome=openingLoss(run),control=controlReserve(run,d,0),single=controlReserve(run,d,1)
  if(outcome.escaped)finals.missThreeEscapes++
  if(outcome.escaped&&outcome.lives===3)finals.missThreeNoHeartLoss++
  if(outcome.metres===run.r.goal&&outcome.reserveShots===1)finals.rescueWins++
  if(single.metres===run.r.goal&&single.reserveShots===1)finals.singleReserveWins++
  if(control.escaped&&control.lives===3)finals.noReserveEscapes++
  finals.maxLockedSeconds=Math.max(finals.maxLockedSeconds,control.lockedSeconds)
}
const tape=wave(days[0]).tape
const paths=days.map(seed=>chaseTrack(seed).path)
let identical=0,rhythm=0,repeat=0,repeatMirrored=0,direct=0,reverse=0,previous
const signature=(path,j)=>Math.abs(path[j].lane-(path[j-1]?.lane??0))
for(const [i,code] of days.entries()){
  const a=paths[i],b=paths[i-1]
  assert.equal(a.length,paths[0].length)
  const same=wave(code,tape).perfect
  if(same)direct++
  else if(wave(code,tape,-1).perfect)reverse++
  const own=wave(code)
  assert(own.perfect,'Incomplete wave recording for '+code)
  const yesterday=previous
  previous=own.tape
  if(!b)continue
  if(wave(code,yesterday).perfect)repeat++
  else if(wave(code,yesterday,-1).perfect)repeatMirrored++
  for(let j=0;j<a.length;j++){
    if(a[j].at!==b[j].at||a[j].jump!==b[j].jump)continue
    if(a[j].lane===b[j].lane)identical++
    if(signature(a,j)===signature(b,j))rhythm++
  }
}
const samples=(days.length-1)*paths[0].length
// Isolate each pattern from the incoming lane of the previous city row.
// Cadence counts taps regardless of direction. Shape also preserves turns,
// after reflecting all lanes so the first non-centre lane is always right.
function variants({start,end}){
  const cadences=[],shapes=[]
  for(const path of paths){
    const rows=path.filter(row=>row.at>start&&row.at<=end)
    const sign=rows.find(p=>p.lane)?.lane||1
    shapes.push(rows.map(p=>[p.at,p.lane*sign,+p.jump].join(':')).join('|'))
    cadences.push(rows.map((p,j)=>[p.at,signature(rows,j),+p.jump].join(':')).join('|'))
  }
  return {start,end,cadences:new Set(cadences).size,shapes:new Set(shapes).size,
    cadenceRepeats:cadences.filter((key,i)=>key===cadences[i-1]).length}
}
const patterns=[...CHAPTERS,...r.battles].sort((a,b)=>a.start-b.start).map(variants)
const daily={days:days.length,rows:paths[0].length,adjacentPairs:days.length-1,samples,identical,rhythm,
  jumpsThatVary:paths[0].filter((row,j)=>paths.some(p=>p[j].jump!==row.jump)).map(row=>row.at),
  patterns,wave:{tapeLength:tape.length,direct,reverse,repeat,repeatMirrored}}
// The same script can be run on the 010 source tree to reproduce the control.
if('reserve' in r){
  for(const p of patterns){
    assert(p.cadences>=3,'Too few rhythms at '+p.start)
    assert.equal(p.cadenceRepeats,0,'Repeating rhythm at '+p.start)
  }
  assert.equal(repeat+repeatMirrored,0,'Yesterday’s wave inputs still work')
  assert.equal(finals.rescueWins,finals.runs)
  assert.equal(finals.singleReserveWins,finals.runs)
  assert.equal(finals.noReserveEscapes,finals.runs)
  assert(finals.maxLockedSeconds<=dt,'Impossible fight continued')
  assert(r.feats.perfectFinish&&!stopped.r.feats.perfectFinish)
  assert(r.feats.points>stopped.r.feats.points)
  assert.equal(late.r.score,r.score)
  assert(late.r.feats.points>r.feats.points&&late.r.feats.near>r.feats.near)
}

// Separate stress test. Omit a fraction of intended commands. Plan the
// direction only once per row so the bot can't instantly repair a miss.
function omissions(probability,skipWaves=false,returnDelay=null){
  const result={probability,runs:64,first:0,withinThree:0,firstLossBefore600:0}
  if(skipWaves)Object.assign(result,{returnDelay,lostHearts:0,shieldsUsed:0,healed:0})
  for(let code=1;code<=result.runs;code++){
    let state=Math.imul(code,0x9e3779b1),checkpoint=null
    for(let trial=1;trial<=(skipWaves?1:3);trial++){
      let counter=null
      const race=new Chase((event,item)=>{
        if(!skipWaves)return
        if(event==='push'&&returnDelay!=null)counter={after:race.time+returnDelay,side:-item.side}
        if(event==='hit'||event==='slip')result.lostHearts++
        if(event==='shield')result.shieldsUsed++
        if(event==='heal')result.healed++
      },code,checkpoint)
      const input=key=>{
        state=(Math.imul(state,1664525)+1013904223)>>>0
        if(state/4294967296>=probability)race.move(key)
      }
      let row=race.path.findIndex(item=>item.at>=race.d)
      let aimed=false,jumped=false,second=0,after=0
      while(!race.done&&race.time<200){
        if(counter&&race.time>=counter.after){input(counter.side);counter=null}
        const next=race.path[row]
        if(next){
          const gap=next.at-race.d
          if(!aimed&&gap<=10){
            aimed=true
            const delta=next.lane-race.lane
            if(delta)input(Math.sign(delta))
            if(Math.abs(delta)>1){second=Math.sign(delta);after=race.time+.16}
          }
          if(second&&race.time>=after){input(second);second=0}
          if(next.jump&&!jumped&&gap/race.speed<=.43){
            if(!skipWaves||!race.pulses.some(p=>p.at===next.at))input(0)
            jumped=true
          }
          if(gap<=0){row++;aimed=jumped=false}
        }
        race.tick(.01)
      }
      assert(race.done)
      if(skipWaves)assert.equal(race.clears,0)
      if(race.d===race.goal){
        if(trial===1)result.first++
        result.withinThree++
        break
      }
      if(trial===1&&race.d<600)result.firstLossBefore600++
      checkpoint=race.checkpoint
    }
  }
  return result
}
const stats={seed,seconds:round(r.time),inputs:inputs.length,segments,gaps,perfect:totals({r,events}),
  lateDodgeReplay:totals(late),idle:totals(idle),
  resume:{from:idle.r.checkpoint.d,nextHit},daily,
  omittedCommands:[.05,.10,.15].map(p=>omissions(p)),
  skipWaveJumps:[omissions(0,true),omissions(0,true,.30)],
  final:{missThree:openingLoss(miss),noReserve:controlReserve(miss,seed,0),
    handsOff:{...totals(stopped),seconds:round(stopped.r.time-stopped.r.victoryAt)},finals},
  moments:events.filter(e=>['theft','clear','duel','breakaway','rescued','flip','win','shield','smash'].includes(e.name))}
console.log(JSON.stringify(stats,null,2))

