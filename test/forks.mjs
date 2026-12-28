import assert from 'node:assert/strict'
import {Chase, chaseTrack, CHASE_GOAL} from '../src/chase.js'
import {CHAPTERS,FORKS} from '../src/chapters.js'

const options=['mall','fair','sewer']
const seeds=[42,957273]
const positions=stars=>stars.map(({at,lane,y})=>[at,lane,y])
const times=rows=>rows.map(row=>row.at).join(',')
let runs=0,retries=0

// Ignore runtime flags (picked, passed, taken), never the geometry of a row.
function layout(track){
  const obstacle=({at,lane,kind})=>[at,lane,kind]
  return {
    path:track.path,stars:positions(track.stars),
    hazards:track.hazards.map(obstacle),pickups:track.pickups.map(obstacle),
    clocks:track.clocks.map(({at,lane})=>[at,lane]),
    pulses:track.pulses.map(({at,side})=>[at,side])
  }
}

// The simulator receives only the same left, right and jump inputs as a player.
// Look up the next row on every tick: the branch replaces future rows in play.
function play(seed,routes,expected,checkpoint=null){
  const label=seed+' '+routes.join('/')+' from '+(checkpoint?.d??0)
  const saves=[],snapshot=structuredClone(checkpoint)
  let coins=0,wins=0
  const r=new Chase((name,target)=>{
    if(name==='checkpoint'){
      assert.deepEqual(target.routes,routes.slice(0,FORKS.filter(f=>f.at<=target.d).length),label)
      if(!checkpoint)saves.push({point:target,snapshot:structuredClone(target)})
    }
    if(name==='coin')coins++
    if(name==='win')wins++
    if(['hit','slip','shield','push','lose'].includes(name))assert.fail(label+' '+name+' at '+r.d)
  },seed,checkpoint)
  const prefix=checkpoint?.routes??[]
  assert.deepEqual(r.routes,prefix,label)
  assert.deepEqual(r.routes,routes.slice(0,prefix.length),label)
  assert.equal(r.score,checkpoint?.score??0,label)
  const available=r.stars.filter(s=>!s.picked)
  assert.equal(r.score+available.length,r.stars.length,label)
  if(checkpoint){
    const original=chaseTrack(seed,prefix)
    assert.deepEqual(layout(r),layout(original),label)
    assert.deepEqual(positions(available),positions(original.stars).slice(r.score),label)
    retries++
  }else{
    assert.deepEqual(r.path.filter(row=>row.fork).map(row=>row.fork),[1,2,3],label)
    runs++
  }

  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false,choices=prefix.length
  while(!r.done&&r.time<210){
    const row=r.path[i]
    if(row){
      const gap=row.at-r.d
      const lane=row.fork?options.indexOf(routes[row.fork-1])-1:row.lane
      if(gap<=10&&lane!==r.lane)r.move(Math.sign(lane-r.lane))
      if(row.jump&&!jumped&&gap/r.speed<=.43){
        r.move(0)
        jumped=true
      }
      if(gap<=0){i++;jumped=false}
    }
    r.tick(1/(seed===42?120:90))
    if(r.routes.length!==choices){
      choices++
      assert.equal(r.routes.length,choices,label)
      assert.deepEqual(r.routes,routes.slice(0,choices),label)
    }
  }

  assert.deepEqual(r.routes,routes,label)
  assert.deepEqual(layout(r),expected,label)
  assert.deepEqual([r.done,r.d,r.defeated,wins],[true,CHASE_GOAL,2,1],label)
  assert.deepEqual([r.lives,r.clockCount,r.clears],[3,9,8],label)
  assert.equal(coins,available.length,label)
  assert.equal(r.score,416,label)
  assert.equal(r.stars.find(s=>!s.picked),undefined,label)
  assert.equal(r.feats.clean,!checkpoint,label)
  assert(r.feats.perfectFinish,label)
  assert.deepEqual(checkpoint,snapshot,'Retry modified its checkpoint: '+label)
  return saves
}

// Identical branches must have identical encounters even when a previous
// chapter used another layout and consumed a different amount of randomness.
function section(track,{id,end}){
  const inside=row=>row.at>FORKS[id-1].at&&row.at<=end
  return {
    path:track.path.filter(inside),hazards:track.hazards.filter(inside),
    pickups:track.pickups.filter(inside),stars:track.stars.filter(inside),
    pulses:track.pulses.filter(p=>p.chapter===id),clocks:track.clocks.filter(c=>c.chapter===id)
  }
}

for(const seed of seeds){
  const branches=CHAPTERS.map(()=>new Map())
  for(const a of options)for(const b of options)for(const c of options){
    const routes=[a,b,c]
    const track=chaseTrack(seed,routes)
    CHAPTERS.forEach((chapter,i)=>{
      const part=section(track,chapter)
      const reference=branches[i].get(routes[i])
      if(reference)assert.deepEqual(part,reference,seed+' '+chapter.name+' '+routes.join('/'))
      else branches[i].set(routes[i],part)
    })

    const expected=layout(track)
    const saves=play(seed,routes,expected)
    assert.deepEqual([...new Set(saves.map(({point})=>point.routes.length))],[0,1,2,3])
    for(const {point,snapshot} of saves){
      assert.deepEqual(point,snapshot,'A later fork changed an earlier checkpoint')
      play(seed,routes,expected,point)
    }
  }
  branches.forEach((map,i)=>{
    const parts=[...map.values()]
    const label=seed+' '+CHAPTERS[i].name
    assert.equal(new Set(parts.map(p=>times(p.clocks))).size,3,'Clock positions: '+label)
    assert.equal(new Set(parts.map(p=>times(p.path.filter(row=>row.jump)))).size,3,'Jump positions: '+label)
  })
}
console.log(runs+' complete runs and '+retries+' checkpoint retries. All branches, stars, clocks and perfect finishes passed.')
