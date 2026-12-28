import assert from 'node:assert/strict'
import {Chase, chaseTrack, IMPACT} from '../src/chase.js'
import {dayTrack} from '../src/chase-ui.js'

// Find all actual rhythms, ignoring horizontal reflection. Check both the
// order of turns and the times of the rings on consecutive daily courses.
const variants=[new Map(),new Map()]
let previous
for(let i=0;i<365;i++){
  const {seed}=dayTrack(new Date(2026,11,27+i,12))
  const track=chaseTrack(seed)
  track.battles.forEach((b,j)=>{
    const last=previous?.[j]
    assert.notDeepEqual(b.shots,last?.shots)
    assert.notDeepEqual(b.lanes,last?.lanes)
    if(!variants[j].has(b.pattern))variants[j].set(b.pattern,{seed,b})
  })
  previous=track.battles
}
assert.deepEqual(variants.map(m=>m.size),[4,4])

// Earn the two reserves via the actual jumps, using the first checkpoint
// in each section. The second section starts with the first reserve intact.
for(const round of [1,2]){
  const n=round-1
  const r=new Chase(()=>{},42,{d:n?1501:298,defeated:n,score:0,streak:0,
    bat:false,clears:4*n,reserve:n,dodged:n?15:0})
  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false
  while(!r.battle&&!r.done&&r.time<35){
    const row=r.path[i],gap=row.at-r.d
    if(gap<=10&&row.lane!==r.lane)r.move(Math.sign(row.lane-r.lane))
    if(!jumped&&row.jump&&gap/r.speed<=.43){r.move(0);jumped=true}
    if(gap<=0){i++;jumped=false}
    r.tick(.01)
    assert.equal(r.reserve,Math.floor(r.clears/4))
  }
  assert.equal(r.battle?.round,round)
  assert.equal(r.checkpoint.clears,4*round)
  assert.equal(r.checkpoint.reserve,round)
}

// Miss a specified ring by aiming at the red lane. To also exercise the
// timeout branch, take the spare lane on selected single volleys.
function play({seed,b},reserve,misses=[],retry=null,spare=false){
  const dt=.01
  const checkpoint=retry??{d:b.start-1,score:0,streak:0,bat:false,
    defeated:b.round-1,reserve,shields:3,clears:4*reserve}
  const warnings=[],throws=[],hits=[],rescues=[],losses=[]
  const r=new Chase((name,target)=>{
    if(name==='boulder')warnings.push({d:r.d,speed:r.speed})
    if(name==='throw')throws.push({time:r.time,target})
    if(name==='bossHit')hits.push(r.time)
    if(name==='rescueShot')rescues.push(target)
    if(name==='lose')losses.push(r.time)
  },seed,checkpoint)
  const rings=r.waves.filter(w=>w.round===b.round)
  let i=0,lastTurn=-1
  while(!r.done&&r.defeated<b.round&&r.time<25){
    const ring=rings[i]
    if(ring&&r.d>=ring.at-10){
      let lane=ring.lane
      if(misses.includes(i)){
        lane=spare&&ring.danger.length===1?-ring.lane-ring.danger[0]:ring.danger[0]
      }
      if(lane!==r.lane&&r.time-lastTurn>=.16){
        r.move(Math.sign(lane-r.lane))
        lastTurn=r.time
      }
      if(r.d>=ring.at)i++
    }
    r.tick(dt)
    if(!r.battle)continue
    assert.equal(r.ringsLeft,rings.filter(w=>!w.done).length)
    assert.equal(r.stillNeeded,b.need-r.hits-Number(!!r.shot))
    if(!r.done)assert(r.stillNeeded<=r.ringsLeft,'Continued with insufficient rings')
    assert.equal(throws.length,hits.length+Number(!!r.shot))
    assert.equal(r.reserve,reserve-rescues.length)
  }
  assert(r.done||r.defeated===b.round)
  assert.deepEqual(rings.flatMap((w,i)=>w.missed?[i]:[]),misses)
  assert.deepEqual(throws.filter(t=>t.target.reserve).map(t=>t.target),rescues)
  assert.equal(new Set(throws.map(t=>t.target)).size,throws.length)
  assert.equal(hits.length,throws.length)
  hits.forEach((time,i)=>{
    const duration=time-throws[i].time
    assert(duration>=IMPACT&&duration<=IMPACT+dt+1e-8)
  })
  warnings.forEach(({d,speed},i)=>{
    const lead=(rings[i].at-d)/speed
    assert(lead<=b.warning+1e-8&&lead>=b.warning-2*dt)
    if(i)assert(d>=rings[i-1].at+1.12,'Warning overlaps preceding pickup')
  })
  for(let j=0;j<5;j++)r.tick(dt)
  assert.equal(losses.length,r.escaped?1:0)
  assert.equal(hits.length,throws.length)
  return {r,warnings,rescues,rings}
}

for(const group of variants)for(const variant of group.values()){
  const {b}=variant,n=b.shots.length
  const unspent=play(variant,1,[0,1])
  assert.equal(unspent.r.reserve,1)
  assert.equal(unspent.r.hits,b.need)
  assert.equal(unspent.warnings.length,n)

  const loss=play(variant,0,[0,1,2],null,true)
  assert(loss.r.escaped&&loss.r.lives>0)
  assert(Math.abs(loss.r.d-b.shots[2])<1.31)
  assert(loss.rings.some(w=>w.missed&&!w.hit))

  // The final projectile still has to land when an uncollected ring has
  // left the pickup window, not just when a boulder causes an early miss.
  for(const spare of [false,true]){
    const rescued=play(variant,1,[n-3,n-2,n-1],null,spare)
    assert.equal(rescued.rescues.length,1)
    assert.equal(rescued.r.defeated,b.round)
    assert.equal(rescued.r.ringsLeft,0)
    assert.equal(rescued.r.reserve,0)
    if(spare&&rescued.rings.at(-1).danger.length===1)
      assert(rescued.rescues[0].at>b.shots.at(-1)+1.12)
  }

  const exhausted=play(variant,1,[0,1,2,3])
  assert(exhausted.r.escaped&&exhausted.r.lives>0)
  assert(Math.abs(exhausted.r.d-b.shots[3])<1.31)
  assert.equal(exhausted.r.reserve,0)
  assert.equal(exhausted.r.checkpoint.reserve,1)
  const retry=play(variant,1,[],exhausted.r.checkpoint)
  assert.equal(retry.r.defeated,b.round)
  assert.equal(retry.r.reserve,1)
  if(b.round===2){
    const twice=play(variant,2,[n-4,n-3,n-2,n-1])
    assert.equal(twice.rescues.length,2)
    assert.equal(twice.r.defeated,2)
    assert.equal(twice.r.reserve,0)
  }
}
console.log('Eight duel variants passed warning, flight, reserve, immediate escape and retry checks.')
