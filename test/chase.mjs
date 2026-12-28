import assert from 'node:assert/strict'
import {Chase, chaseTrack, CHASE_GOAL, IMPACT, ROLL, RELEASE, DELIVERY, SNOWBALLS_NEEDED} from '../src/chase.js'
import {FORKS} from '../src/chapters.js'
import {LANE, parseTrack, trackCode} from '../src/race.js'

// Only issue ordinary player inputs. The arena tests below may substitute
// a missed pickup or a deliberate collision for the recommended lane.
function play(seed, checkpoint = null, choose = row => row.lane) {
  const dt = 1 / [90, 120, 144][seed % 3]
  const events = []
  const r = new Chase((name, target) => {
    events.push({name, at:r.d, time:r.time, round:r.battle?.round, target})
  }, seed, checkpoint)
  let turn = r.path.findIndex(row => row.at >= r.d)
  let jumped = false
  function advance(until = CHASE_GOAL) {
    while (!r.done && r.time < 210 && r.d < until) {
      const row = r.path[turn]
      if (row) {
        const gap = row.at - r.d
        if (gap <= 10) {
          const lane = choose(row)
          if (r.lane !== lane) r.move(Math.sign(lane - r.lane))
        }
        if (row.jump && !jumped && gap / r.speed <= .43) {
          r.move(0)
          jumped = true
        }
        if (gap <= 0) {
          turn++
          jumped = false
        }
      }
      r.tick(dt)
    }
    assert(r.done || r.d >= until, 'Chase stalled')
  }
  const all = name => events.filter(e => e.name === name)
  return {r, events, all, advance, dt}
}

function perfect(seed) {
  const {r, all, events, advance, dt} = play(seed)
  const original = chaseTrack(seed)
  for (const list of [r.stars, r.hazards, r.pickups, r.path, r.waves,r.pulses,r.clocks]) {
    assert(list.every(({at}, i) => at >= 0 && at < r.goal && (!i || list[i-1].at <= at)))
  }
  for (const wave of r.waves) assert(!wave.danger.includes(wave.lane))
  const deliveries=r.hazards.filter(h=>DELIVERY.includes(h.kind))
  for(const kind of ['vanZozo','vanVamdex','vanWW','heap','drift','zozo','ww']){
    assert(r.hazards.some(h=>h.kind===kind),'Missing '+kind)
  }
  assert(r.hazards.filter(h=>h.kind.startsWith('van')).every(h=>Math.abs(h.lane)===1))
  let previous=0
  // A lane decision replaces one delivery row. Keep both approaches short.
  for(const at of [...deliveries,...FORKS,{at:r.goal}].map(h=>h.at).sort((a,b)=>a-b)){
    assert(at-previous<=26,'Delivery gap '+previous+'..'+at)
    assert((at-previous)/r.speedAt(previous)<2.42,'Empty street at '+previous)
    previous=at
  }
  for(const w of r.waves){
    assert(!r.hazards.some(h=>Math.abs(h.at-w.at)<7&&w.lane===h.lane))
  }
  advance()
  assert.equal(r.d, CHASE_GOAL)
  assert.equal(r.clockCount,9)
  assert.equal(r.clears,8)
  assert.equal(r.shields,3)
  assert.equal(r.reserve,2)
  assert(r.feats.perfectFinish && r.feats.clean)
  assert(r.feats.points>=6960)
  assert.deepEqual(all('checkpoint').map(e=>e.target.d),[76,298,599,774,841,1141,1501,1803,2054])
  assert.deepEqual(all('countdown').map(e=>e.target),[3,2,1])
  assert.equal(all('shield').length,0)
  assert.equal(all('push').length,0)
  assert.equal(all('clockHit').length,9)
  assert.equal(all('flip').length,2)
  assert.deepEqual(all('chapter').map(e=>e.target.id),[1,2,3])
  assert.deepEqual(all('grip').map(e=>Math.floor(e.at)),[312,847,1507])
  assert.equal(r.lives, 3)
  assert.equal(all('hit').length + all('slip').length, 0)
  const missed = r.stars.find(s => !s.picked)
  assert(!missed, 'Missed star ' + JSON.stringify(missed))
  assert.equal(r.score, r.stars.length)
  assert.equal(all('coin').length, r.stars.length)
  assert.equal(all('theft').length, 1)
  assert.equal(all('storm').length, r.raids.length)
  assert.deepEqual(all('duel').map(e => e.round), [1,2])
  const shots = all('throw'), hits = all('bossHit')
  for (const list of [shots,hits]) {
    assert.deepEqual(list.map(e => e.round), SNOWBALLS_NEEDED.flatMap((n,i)=>Array(n).fill(i+1)))
  }
  assert.equal(new Set(shots.map(e => e.target)).size, shots.length)
  assert(RELEASE > 0 && RELEASE < IMPACT)
  hits.forEach(({time}, i) => {
    const flight = time - shots[i].time
    assert(flight >= IMPACT && flight <= IMPACT + dt + 1e-8)
  })
  assert(all('jump').every(e => !e.round))
  assert.equal(r.defeated, 2)
  assert.deepEqual(events.filter(e => ['breakaway','rescued','win','lose'].includes(e.name))
    .map(e => e.name), ['breakaway','rescued','win'])
  const time = r.time
  r.tick(dt)
  assert.equal(r.time, time)
  assert.equal(all('win').length, 1)
  // The generator must reproduce even mutable hazards and wave flags afresh.
  assert.deepEqual(chaseTrack(parseTrack(trackCode(r.seed))), original)
  return r.score
}

let stars = 0
for (let seed = 1; seed <= 256; seed++) {
  try { stars += perfect(seed) }
  catch (error) {
    error.message = 'Track ' + trackCode(seed) + ' — ' + error.message
    throw error
  }
}
console.log('256 chase tracks, ' + stars + ' stars, '+SNOWBALLS_NEEDED.join(' + ')+' automatic throws per run, no damage.')

const seed = 42
const route = chaseTrack(seed)
const [first, second] = route.battles
const entry = {d:first.start-1,score:10,streak:10,bat:true,defeated:0,collected:0,shields:0,clears:0}
const waveAt = new Map(route.waves.map(w => [w.at,w]))
const spareLane = wave => [-1,0,1].find(l => l !== wave.lane && !wave.danger.includes(l))
const waves = route.waves.filter(w => w.round === 1)

// Missing the first snowball is recoverable. Jump is ignored even with a bat.
{
  const {r, all, advance} = play(seed, entry, row =>
    row.at === waves[0].at ? spareLane(waves[0]) : row.lane)
  advance(first.start)
  assert.equal(r.battle.round, 1)
  r.move(0)
  advance(waves[0].at + 2)
  assert.equal(all('throw').length, 0)
  assert.equal(all('jump').length, 0)
  assert.equal(r.y, 0)
  advance(first.end)
  assert.equal(r.defeated, 1)
  assert.equal(r.lives, 3)
  assert.equal(r.bat, true)
  assert.equal(all('bossHit').length, first.need)
  assert.equal(all('throw')[0].target.at, waves[1].at)
}

// Three clean dodges without a pickup leave too few hits to win.
{
  const {r, events, advance} = play(seed, entry, row => {
    const w = waveAt.get(row.at)
    return w?.round === 1 && waves.indexOf(w)%3===0 ? spareLane(w) : row.lane
  })
  advance()
  assert(r.done && r.escaped)
  assert.equal(r.lives, 3)
  assert.equal(r.defeated, 0)
  assert.equal(events.at(-1).name, 'lose')
  assert.deepEqual(r.checkpoint,{...entry,routes:['fair'],dodged:0,reserve:0,feats:{
    points:100,near:0,chains:0,combo:0,bestCombo:0,clean:false,lastStars:0,perfectFinish:false,index:120
  }})
}

// Lose in round two. A retry restores the score, not the spent lives,
// projectiles, or flags from the failed attempt. No replay of round one.
{
  const failed = play(seed, null, row => {
    const w = waveAt.get(row.at)
    return w?.round === 2 ? w.danger[0] : row.lane
  })
  failed.advance()
  // All five misses now exhaust both backup shots and end the fight early.
  assert(failed.r.escaped)
  assert.equal(failed.r.lives,1)
  assert.equal(failed.all('rescueShot').length,2)
  assert.equal(failed.r.reserve,0)
  assert(failed.r.d<second.end)
  assert.equal(failed.events.at(-1).name, 'lose')
  const saved = failed.r.checkpoint
  assert.equal(saved.d, second.start-1)
  assert.equal(saved.defeated, 1)
  const {r, all, events, advance} = play(seed, saved)
  for (const key of ['d','score','streak','bat','defeated']) assert.equal(r[key], saved[key])
  assert.equal(r.lives, 3)
  assert.equal(r.shot, null)
  assert.equal(r.hits, 0)
  advance()
  assert.deepEqual(all('duel').map(e => e.round), [2])
  assert.equal(all('bossHit').length, second.need)
  assert.equal(r.score, saved.score + all('coin').length)
  assert.equal(r.score, r.stars.length)
  assert.equal(events.at(-1).name, 'win')
}
console.log('Missed snowball, escape, boulder damage and checkpoint replay passed.')

// Hit each type of parcel from a jump. Test steering, single damage and
// buffering a jump on recovery with normal controller inputs.
for (const kind of ['zozo','ww','heap']) {
  const events=[]
  const r = new Chase(name=>events.push(name), seed)
  const stack = r.hazards.find(h=>h.kind===kind)
  r.d=stack.at-stack.depth-.03
  r.lane=stack.lane
  r.turnFrom=r.x=r.lane*LANE
  r.y=1.2
  r.tick(1/120)
  const {collision}=r
  assert.equal(collision.kind,kind)
  assert(collision.height>1 && !collision.fatal && stack.broken)
  assert.equal(r.lives,2)
  r.move(0)
  r.move(stack.lane===1?-1:1)
  const age=()=>r.time-collision.time
  while(age()<.62)r.tick(1/120)
  assert.equal(r.x,r.lane*LANE)
  assert.equal(r.y,0)
  assert(!r.jumpOnRise)
  r.move(0)
  assert(r.jumpOnRise)
  while(age()<ROLL)r.tick(1/120)
  assert.equal(r.y,0)
  assert(r.immune>0)
  r.tick(1/120)
  assert(r.y>0)
  assert(r.d-collision.d<r.speed*ROLL*.65)
  while(age()<1.07)r.tick(1/120)
  assert.equal(r.immune,0)
  assert.equal(events.filter(n=>n==='hit').length,1)
  assert.equal(events.filter(n=>n==='jump').length,1)
}

// The first boulder and a robot cross the same lane. A single mistake
// costs one heart. A fatal roll stops the race and can never emit two losses.
for(const lives of [1,3]){
  const events=[]
  const r=new Chase(name=>events.push(name),seed,entry)
  r.lives=lives
  while(!r.done&&r.d<first.start+30)r.tick(1/120)
  assert.equal(r.collision.kind,'snow')
  assert.equal(r.collision.fatal,lives===1)
  assert.equal(r.lives,lives-1)
  assert.equal(r.shot,null)
  assert.equal(r.bat,true)
  r.move(0)
  r.tick(1/120)
  assert.equal(r.y,0)
  assert.equal(events.filter(n=>n==='hit').length,1)
  assert.equal(events.filter(n=>n==='lose').length,lives===1?1:0)
}
console.log('Parcel rolls, steering and buffered jump, boulder recovery and fatal collision passed.')

// Begin just before a real collision volume. Drive the same tick loop as
// the game to test the three reactions independently from path following.
function contact(at,kind,lives=3,offset=0){
  const events=[]
  const r=new Chase(name=>events.push(name),42)
  const o=r.hazards.find(h=>h.at===at&&h.kind===kind)
  assert(o,kind+' at '+at)
  r.lives=lives
  r.x=r.turnFrom=o.lane*LANE+offset
  r.turnTime=0
  r.lane=o.lane
  r.d=o.at-o.depth-.025
  const dt=1/120
  r.tick(dt)
  const c=r.collision
  assert(c && c.kind===kind)
  assert.equal(c.fatal,lives===1)
  assert.equal(r.lives,lives-1)
  const until=age=>{
    while(!r.done&&r.time-c.time<age)r.tick(dt)
  }
  return {r,o,c,until,events}
}
for(const [at,kind] of [[130,'vanZozo'],[207,'vanWW'],[226,'vanVamdex'],[797,'vanZozo']]){
  for(const offset of [0,1.08]){
    const lane=route.hazards.find(h=>h.at===at&&h.kind===kind).lane
    const {r,c,o,until,events}=contact(at,kind,3,-offset*lane)
    assert.equal(c.reaction,'van')
    assert.equal(c.side,-lane)
    assert.equal(r.lane,0)
    assert.equal(o.hitSound,'vanHit')
    until(.14)
    assert(Math.abs(r.x)<Math.abs(c.x)&&r.x*lane>0)
    r.move(lane)
    until(.36)
    assert.equal(r.x,0)
    r.move(lane)
    assert.equal(r.lane,0)
    until(.74)
    assert.equal(r.x,0)
    assert.equal(events.filter(n=>n==='hit'||n==='slip').length,1)
    assert(r.immune>0)
    assert.equal(r.slip,0)
    assert(r.d>=c.clearAt)
    r.move(lane)
    assert.equal(r.lane,lane)
  }
}
{
  const {r,until}=contact(130,'vanZozo')
  until(.14)
  r.move(-1)
  until(.3)
  assert.equal(r.lane,0)
  r.move(0)
  until(.65)
  assert.equal(r.x,-LANE)
  assert(r.y>0)
}
{
  const {r,c,o,until}=contact(150,'drift',3,.24)
  assert.equal(c.reaction,'drift')
  assert.equal(o.groove,c.x-o.lane*LANE)
  assert(Math.abs(o.groove-.24)<.01)
  assert.equal(o.hitSound,'driftHit')
  assert(!o.broken)
  r.move(1)
  until(.4)
  assert.equal(r.x,0)
  assert(r.d>150+o.depth)
  assert(r.immune>0)
  until(.95)
  assert.equal(r.travelFactor(),1)
}
{
  const {r,c,until}=contact(130,'ice')
  assert.equal(c.reaction,'ice')
  r.move(-1)
  until(.26)
  assert(r.x<0&&r.x>-LANE)
  until(.85)
  assert.equal(r.slip,0)
  assert.equal(r.x,-LANE)
}
for(const [at,kind] of [[130,'ice'],[150,'drift'],[207,'vanWW']]){
  const {r,events}=contact(at,kind,1)
  const start=r.d
  r.tick(.01)
  assert.equal(r.d,start)
  assert.equal(r.done,true)
  assert.equal(events.filter(e=>e==='lose').length,1)
}
console.log('Ice traction, snowbank passage, both rebound directions, protection, queued inputs and last life passed.')

// Preserve campaign rewards without re-acquiring items from earlier chapters.
{
  const original=play(seed)
  original.advance()
  for(const {target:save} of original.all('checkpoint')){
    const next=play(seed,save)
    assert.equal(next.r.clockCount,next.r.clocks.filter(c=>c.at<save.d).length)
    assert.equal(next.r.shields,save.shields)
    assert.equal(next.r.clears,save.clears)
    assert.equal(next.r.reserve,save.reserve)
    assert.equal(next.r.pulses.filter(p=>p.dodged).length,save.clears)
    next.advance()
    assert.equal(next.r.score,next.r.stars.length,'unreachable stars from '+save.d)
    assert.equal(next.r.clockCount,9)
    assert.equal(next.r.shields,3)
    assert.equal(next.r.clears,8)
    assert.equal(next.r.lives,3)
    assert.equal(next.r.d,CHASE_GOAL)
  }
}
// The third watch is a defence against one hit, even on the last heart.
// Missing a watch never ends the run. Safety is identical in calm mode.
{
  const s=play(seed)
  s.r.calm=true
  s.advance(576)
  assert.equal(s.r.clockCount,3)
  s.r.lives=1
  const streak=s.r.streak
  s.r.damage({kind:'snow',lane:0})
  s.r.damage({kind:'snow',lane:0})
  assert.equal(s.r.shields,0)
  assert.equal(s.r.lives,1)
  assert.equal(s.r.streak,streak)
  assert.equal(s.all('shield').length,1)
  assert.equal(s.r.collision.reaction,'guard')
  assert.equal(s.r.collision.fatal,false)
  assert(!s.r.done)
  s.advance()
  assert.equal(s.all('flip').length,0)
  assert.equal(s.all('grip').length,0)
  assert.equal(s.r.defeated,2)
  const skipped=play(seed,null,row=>row.at===382?0:row.lane)
  skipped.advance()
  assert.equal(skipped.r.clockCount,8)
  assert.equal(skipped.r.d,CHASE_GOAL)
  assert.equal(skipped.r.defeated,2)
}
{
  for(const side of [-1,1]){
    const r=new Chase(()=>{},seed)
    const w=r.pulses.find(x=>x.side===side)
    r.d=w.at-.05
    r.tick(.01)
    assert.equal(r.lane,side)
    assert(w.done&&!w.dodged)
    assert.equal(r.pushedAt,r.time)
    assert.equal(r.pushSide,side)
    assert.equal(r.lives,3)
    r.tick(.01)
    assert.equal(r.clears,0)
  }
}
console.log('Campaign checkpoints, progress, shield, missed watch, ground shove and calm mode passed.')
