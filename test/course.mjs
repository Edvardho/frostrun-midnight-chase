import assert from 'node:assert/strict'
import {GOAL, HEIGHT, LANE, Race, course, track, parseTrack, trackCode, freshTrack, kinds, BAT_BEAT, BAT_RANGE, CHAIN, MAGNET_SECONDS, PULL} from '../src/race.js'

function seeded(seed) {
  let state = Math.imul(seed, 0x9e3779b1)
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

function simulate(route) {
  const events = []
  const race = new Race(name => events.push(name), route)
  const count = name => events.filter(e => e === name).length
  function until(predicate, dt = 1/120) {
    const deadline = race.time + 80
    while (!predicate()) {
      assert(!race.done && race.time < deadline, 'Simulation stopped before the expected event')
      race.tick(dt)
    }
  }
  return {race, events, count, until}
}

function checkCourse(seed) {
  const route = track(seed)
  // Preserve the numbering testers already used in the review simulations.
  assert.deepEqual(route,{seed,...course(seeded(seed))})
  const {race, events, count} = simulate(route)
  const {hazards, path, stars} = route
  assert(path.length > 0 && stars.length > 0 && hazards.length > 0)
  for (const list of [hazards, path, stars]) {
    let prev = 0
    for (const {at, lane} of list) {
      assert(at >= prev && at < GOAL)
      assert([-1,0,1].includes(lane))
      prev = at
    }
  }
  let lane = 0
  for (const row of path) {
    assert(Math.abs(row.lane - lane) <= 1, 'Required two lane changes in one encounter')
    lane = row.lane
    const obstacle = hazards.find(h => h.at === row.at && h.lane === lane)
    assert.equal(Boolean(obstacle), row.jump)
    if (row.jump) assert(obstacle.height < HEIGHT, 'Jump path blocked by a tall obstacle')
    const trail = stars.filter(s => Math.abs(s.at - row.at) < 6)
    assert.equal(trail.length, 4)
    assert(trail.every(s => s.lane === lane))
    const center = trail.find(s => s.at === row.at)
    assert.equal(center.y > HEIGHT, row.jump, 'Star arc disagrees with jump instruction')
  }

  // React to the route with normal inputs only. Include the return to center
  // for the last straight, with the same nine-metre decision window.
  const turns = [...path, {at: stars.find(s => s.at > path.at(-1).at + 6).at, lane: 0}]
  const dt = 1 / [90, 120, 144][seed % 3]
  let turn = 0, jumped = false
  while (!race.done && race.time < 80) {
    const row = turns[turn]
    if (row) {
      const gap = row.at - race.d
      if (gap < 9 && race.lane !== row.lane) race.move(Math.sign(row.lane - race.lane))
      if (row.jump && !jumped && gap / race.speed <= .43) {
        race.move(0)
        jumped = true
      }
      if (gap <= 0) {
        turn++
        jumped = false
      }
    }
    race.tick(dt)
  }
  assert.equal(race.d, GOAL)
  assert.equal(race.lives, 3)
  assert(hazards.every(o => !o.deliveryHit && !o.hitSound))
  assert.equal(count('jump'), path.filter(row => row.jump).length)
  assert.equal(count('land'), count('jump'))
  assert.equal(count('coin'), stars.length)
  assert.equal(race.score, stars.length)
  assert.equal(race.streak, stars.length)
  assert(stars.every(s => s.picked), 'Missed a star on the recommended route')
  assert.equal(events.at(-1), 'win')
  const time = race.time
  race.move(1)
  race.tick(dt)
  assert.equal(race.time, time)
  assert.equal(race.lane, 0)
  assert.equal(count('win'), 1)
  return race.score
}

function fixture(...entries) {
  const hazards = entries.map(([at, kind]) => ({at, kind, lane: 0, ...kinds[kind]}))
  return simulate({hazards, stars: [{at: 2, lane: 0, y: .91}], path: []})
}

// A jump must clear short obstacles, but never a courier or a wall of boxes.
for (const kind of Object.keys(kinds)) {
  const {race, count, until} = fixture([10, kind])
  until(() => (10 - race.d) / race.speed <= .43)
  race.move(0)
  until(() => race.d >= 10)
  assert(Math.abs(race.y - HEIGHT) < .02)
  race.move(0)
  until(() => race.d >= 18)
  assert.equal(count('jump'), 1, 'An early mid-air input must expire before landing')
  assert.equal(count('land'), 1)
  const tall = ['blue','yellow','zozo','ww','heap','vanZozo','vanWW','vanVamdex'].includes(kind)
  assert.equal(race.lives, tall ? 2 : 3, kind)
  assert.equal(count('bell'), Number(['blue','yellow'].includes(kind)), kind)
}

{
  const {race, count, events, until} = fixture([8,'ww'], [12,'blue'], [27,'zozo'], [48,'yellow'])
  until(() => race.d >= 5)
  assert.equal(race.streak, 1)
  until(() => race.d >= 14)
  assert(race.immune > 0)
  assert.equal(race.lives, 2, 'The second impact should be ignored during immunity')
  assert.equal(count('hit'), 1)
  assert.equal(race.streak, 0)
  assert.equal(race.score, 1)
  until(() => race.d >= 24)
  assert.equal(race.immune, 0)
  until(() => race.done)
  assert.equal(race.lives, 0)
  assert.equal(count('hit'), 3)
  assert.equal(events.at(-1), 'lose')
  race.tick(1/90)
  assert.equal(count('lose'), 1)
  assert.equal(count('win'), 0)
}

{
  const {race, count, until} = fixture([8,'ice'])
  until(() => race.d >= 8)
  assert.equal(race.lives, 2)
  assert.equal(count('slip'), 1)
  assert(race.slip > 0)
  race.move(1)
  const start = race.time
  until(() => race.time >= start + .25)
  assert(race.x > 0 && race.x < LANE, 'Ice should slow a lane change')
  until(() => race.slip === 0)
  assert.equal(race.x, LANE)
  race.move(-1)
  const recovered = race.time
  until(() => race.time >= recovered + .25)
  assert.equal(race.x, 0, 'Steering should recover when the slip ends')
}

const samples = 256
let stars = 0
for (let seed = 1; seed <= samples; seed++) {
  try {
    stars += checkCourse(seed)
  } catch (error) {
    error.message = `Course seed ${seed}: ${error.message}`
    throw error
  }
}
console.log(`Passed ${samples} seeded courses at 90/120/144 Hz, ${stars} stars, zero hits.`)
console.log('Passed jumps, courier warnings, damage, immunity, ice, loss and finish checks.')

function armed(...entries) {
  const sim = fixture(...entries)
  sim.race.pickups.push({at: 2, lane: 0, kind: 'bat'})
  sim.until(() => sim.race.bat)
  return sim
}

// A manual swing can start well before its wave reaches the vehicle.
// Neither the reaction nor the sound may start on the anticipation frames.
function checkDeliveryImpact({race, count, until}, target, bat) {
  const event = bat ? 'smash' : 'hit'
  until(() => {
    if (count(event)) return true
    assert.equal(target.deliveryHit, undefined)
    assert.equal(target.hitSound, undefined)
    return false
  })
  const hit = target.deliveryHit
  const z = (race.d - target.at) * target.motion
  assert.equal(hit.time, race.time)
  assert.equal(hit.time, bat ? race.impactAt : target.contact)
  assert.equal(hit.bat, bat)
  assert.equal(hit.dir, target.lane ? -target.lane : target.kind === 'yellow' ? -1 : 1)
  assert.equal(hit.z, bat ? Math.min(-1, z) : z)
  assert.equal(hit.travel, (race.d - target.at) * (target.motion - 1))
  assert.equal(target.hitSound, target.kind + (bat ? 'Smash' : 'Bump'))
  if (!bat) assert(Math.abs(z) <= target.depth)
  assert.equal(count(event), 1)
}

for (const kind of ['blue', 'yellow', 'robot']) {
  for (const manual of [true, false]) {
    const sim = armed([15, kind], [24, kind])
    const {race, count, until} = sim
    const [target, next] = race.hazards
    // Grabbing a second bat cannot stack another hit or refresh the animation.
    const acquired = race.batAt
    race.pickups.push({at: 4, lane: 0, kind: 'bat'})
    assert.equal(race.strike(), false, 'An out-of-range strike must miss safely')
    until(() => (target.at - race.d) * target.motion <= BAT_RANGE)
    assert.equal(race.batAt, acquired)
    assert.equal(count('bat'), 1)
    assert.equal(race.target(), target)
    if (manual) {
      assert.equal(race.strike(), true)
      assert.equal(race.bat, false)
      assert.equal(race.pending, target)
      assert.equal(count('smash'), 0)
      assert.equal(race.strike(), false)
    } else {
      until(() => race.windup())
      const {age, low} = race.windup()
      assert(age >= 0 && age < BAT_BEAT)
      assert.equal(low, kind === 'robot')
      assert.equal(race.bat, true, 'Anticipation must not spend the charge')
    }
    checkDeliveryImpact(sim, target, true)
    const firstImpact = {...target.deliveryHit}
    until(() => race.d >= 17)
    assert.equal(race.swingLow, kind === 'robot')
    assert.equal(race.pending, null)
    assert.equal(race.lastImpact, target)
    assert.equal(race.magnet>0, manual)
    if(manual)assert(target.flight>0 && target.impactZ < -1.72)
    assert.equal(race.bat, false)
    assert.equal(race.lives, 3)
    assert.equal(race.streak, 1)
    assert(Math.abs(race.impactAt - race.swingAt - BAT_BEAT - (target.flight || 0)) < 1 / 120 + 1e-8)
    checkDeliveryImpact(sim, next, false)
    until(() => race.d >= 26)
    assert.deepEqual(target.deliveryHit, firstImpact)
    assert.equal(race.lives, 2, 'The next collision must deal damage')
    assert.equal(count('swing'), 1)
    assert.equal(count('smash'), 1)
    assert.equal(race.deflections, 1)
    assert.equal(count('hit'), 1)
  }
  // Both outer lanes send the vehicle inwards, even on a fatal collision.
  for (const lane of [-1, 1]) {
    const sim = fixture([15, kind])
    const {race, count, events} = sim
    const [target] = race.hazards
    target.lane = lane
    race.lives = 1
    race.move(lane)
    checkDeliveryImpact(sim, target, false)
    assert.equal(race.deliveryCrash, true)
    assert.equal(race.lives, 0)
    assert.equal(race.done, true)
    assert.deepEqual(events.slice(-2), ['hit', 'lose'])
    race.tick(1/90)
    assert.equal(count('hit'), 1)
    assert.equal(count('lose'), 1)
    assert.equal(count('smash'), 0)
  }
  // The player can still get out of the way after anticipation begins.
  const {race, count, until} = armed([12, kind])
  until(() => race.windup())
  race.move(kind === 'robot' ? 0 : 1)
  until(() => race.d >= 14)
  assert.equal(race.strike(), false)
  assert.equal(race.lives, 3)
  assert.equal(race.bat, true)
  assert.equal(count('swing'), 0)
  assert.equal(count('smash'), 0)
  assert.equal(count('hit'), 0)
  assert.equal(race.hazards[0].deliveryHit, undefined)
  assert.equal(race.hazards[0].hitSound, undefined)
}
console.log('Passed all delivery reactions, bat timing, sound selection, dodge and final heart checks.')

for (const kind of ['zozo', 'ww', 'barrier', 'ice']) {
  const {race, count, until} = armed([12, kind], [16, 'blue'], [32, 'robot'])
  until(() => race.d >= 10)
  assert.equal(race.strike(), false, 'Cannot hit through ' + kind)
  until(() => race.d >= 12)
  assert.equal(race.lives, 2)
  assert.equal(count(kind === 'ice' ? 'slip' : 'hit'), 1)
  assert.equal(race.streak, 0)
  assert(race.immune > 0)
  assert.equal(race.strike(), false)
  until(() => race.d >= 18)
  assert.equal(race.bat, true, 'An immune runner keeps the bat')
  assert.equal(count('smash'), 0)
  until(() => race.d >= 34)
  assert.equal(count('smash'), 1)
  assert.equal(race.lives, 2)
}

{
  const stars = [-1, 0, 1].map(lane => ({at: 5, lane, y: lane ? .91 : 2.69}))
  const pickups = [{at: 3, lane: 0, kind: 'magnet'}]
  const {race, count, until} = simulate({hazards: [], stars, pickups})
  until(() => race.magnet > 0)
  const start = race.time
  assert.equal(race.magnet, MAGNET_SECONDS)
  assert(stars.every(s => s.pullAt === start && !s.picked))
  until(() => race.score > 0)
  assert(race.time - start >= PULL)
  assert.equal(race.score, 3)
  until(() => race.magnet < PULL / 2)
  const late = {at: race.d + 4, lane: -1, y: 2.69}
  stars.push(late)
  until(() => race.magnet === 0)
  assert(Math.abs(race.time - start - MAGNET_SECONDS) < 1 / 120 + 1e-8)
  assert(late.pullAt && !late.picked)
  const untouched = {at: race.d + 6, lane: 1, y: .91}
  stars.push(untouched)
  until(() => race.d > untouched.at + 2)
  assert(late.picked, 'In-flight stars must finish after expiry')
  assert(!untouched.pullAt && !untouched.picked)
  assert.equal(count('magnet'), 1)
  assert.equal(count('coin'), 4)
  assert.equal(race.score, 4)
}

{
  const {race, count, until} = fixture([8, 'ww'], [26, 'barrier'])
  until(() => race.d > 28)
  assert.equal(race.lives, 1)
  for (let i = 0; i < CHAIN * 3; i++) race.stars.push({at: 30 + i * 2, lane: 0, y: .91})
  for (let i = 1; i <= 3; i++) {
    until(() => race.streak === CHAIN * i - 1)
    assert.equal(race.lives, i)
    until(() => race.streak === CHAIN * i)
    assert.equal(race.lives, Math.min(i + 1, 3))
    assert.equal(count('heal'), Math.min(i, 2))
  }
}

{
  const {race, count, until} = fixture()
  race.dive()
  assert.equal(count('dive'), 0)
  race.move(0)
  until(() => race.y > 1)
  assert(race.vy > 0)
  race.move(0)
  race.dive()
  race.dive()
  assert(race.vy < 0)
  assert.equal(count('dive'), 1)
  until(() => race.time > .45)
  assert.equal(race.y, 0)
  assert.equal(count('land'), 1)
  assert.equal(count('jump'), 1, 'Dive must cancel a buffered jump')
}

console.log('Passed manual and automatic bat, dodge, magnet, healing and dive checks.')

for(const seed of [0,1,7,42,98765,999999]){
  const original=track(seed)
  const r=new Race(()=>{},track(seed))
  for(let i=0;i<500;i++)r.tick(1/120)
  assert.deepEqual(track(parseTrack(trackCode(seed))),original)
  assert.notEqual(freshTrack(seed),seed)
  assert.notDeepEqual(track((seed+1)%1000000).hazards,original.hazards)
}
for(const text of ['','  ','-1','1.2','2e3','1abc','1234567','12 34']){
  assert.equal(parseTrack(text),null)
}
for(const invalid of [-1,1.1,1000000,NaN])assert.throws(()=>track(invalid),RangeError)
console.log('Passed deterministic replay, boundaries, and track number checks.')
