import assert from 'node:assert/strict'
import {Chase} from '../src/chase.js'

function run({hz=120,checkpoint=null,seed=42,late=false}={}){
  const events=[]
  const r=new Chase((name,target)=>{
    events.push({name,target,d:r.d,points:r.feats.points})
  },seed,checkpoint)
  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false
  function advance(until,steer=false){
    while(!r.done&&r.d<until&&r.time<185){
      const row=r.path[i]
      if(steer&&row){
        const gap=row.at-r.d
        const shift=row.lane-r.lane
        const delay=late&&Math.abs(shift)===1&&r.battle?.round>r.defeated
        if(shift&&gap<=(delay?r.speed*.28+1.12:10))r.move(Math.sign(shift))
        if(!jumped&&row.jump&&gap/r.speed<=.43){
          r.move(0)
          jumped=true
        }
        if(gap<=0){i++;jumped=false}
      }
      r.tick(1/hz)
    }
    assert(r.done||r.d>=until)
  }
  const all=name=>events.filter(e=>e.name===name)
  return {r,advance,all}
}

for(const hz of [90,120,144]){
  const {r,advance,all}=run({hz})
  advance(20)
  r.move(-1)
  advance(22)
  assert.equal(r.feats.near,0,'must clear the entire obstacle')
  advance(31)
  assert.deepEqual(all('feat').map(e=>e.target),[{kind:'near',points:100}])
  assert.equal(r.feats.points,r.score*10+100)
  assert.equal(r.feats.near,1)
  assert.equal(r.feats.combo,2,'missed stars break the perfect streak')
  assert.equal(r.streak,6,'the original healing streak is independent')
  assert.equal(r.lives,3)
}

// A close call with a giant snowball also counts. The second obstacle in
// the same lane three metres later must not give a second reward.
{
  const checkpoint={d:599,score:0,defeated:0,streak:0,bat:false}
  const {r,advance,all}=run({checkpoint})
  const first=r.waves.find(w=>w.round===1)
  advance(first.at-4)
  r.move(first.lane)
  advance(first.at+7)
  assert.equal(all('throw').length,1)
  assert.equal(r.feats.near,1)
  assert.equal(r.lives,3)
}

// The first courier and the boxes opposite it give deterministic test cases.
for(const scenario of ['early','late','immune','jump','bat','shield','reversal','training']){
  const {r,advance,all}=run()
  r.training=scenario==='training'
  advance(scenario==='early'?13:scenario==='late'?22:20)
  if(scenario==='immune')r.immune=1
  if(scenario==='bat')r.bat=true
  if(scenario==='shield')r.shields=1
  r.move(scenario==='shield'?1:-1)
  if(scenario==='jump')r.move(0)
  if(scenario==='reversal')r.move(1)
  advance(35)
  assert.equal(r.feats.near,0,scenario)
  assert.equal(all('feat').length,0,scenario)
  if(scenario==='training')assert.equal(r.feats.points,0)
  if(scenario==='late'||scenario==='reversal'){
    assert.equal(r.lives,2)
    assert.equal(r.feats.clean,false)
  }
  if(scenario==='shield'){
    assert.equal(all('shield').length,1)
    assert.equal(r.feats.clean,true)
  }
}

// A full set of hearts on restart can't turn a fatal hit into a clean run.
{
  const {r,advance}=run()
  advance(90)
  assert.equal(r.lives,0)
  assert.equal(r.checkpoint.d,76)
  const retry=run({checkpoint:r.checkpoint})
  assert.equal(retry.r.lives,3)
  retry.advance(2100,true)
  assert.equal(retry.r.d,2100)
  assert.equal(retry.r.feats.clean,false)
}

for(const [seed,hz] of [[42,90],[957273,120],[1,144]]){
  const {r,advance,all}=run({hz,seed})
  advance(2100,true)
  assert.equal(r.score,416)
  assert.equal(r.lives,3)
  assert.deepEqual(r.feats,{
    points:6960,near:0,chains:20,combo:416,bestCombo:416,
    clean:true,lastStars:24,perfectFinish:true
  })
  assert.equal(all('feat').length,20)
  assert(all('feat').every(e=>e.target.kind==='chain'&&e.target.points===100))
  assert.equal(all('win')[0].points,6960,'finish bonuses visible during the win callback')
  r.tick(1/hz)
  assert.equal(r.feats.points,6960)
  const checkpoint=all('checkpoint').at(-1).target
  assert.equal(checkpoint.d,2054)
  assert.equal(checkpoint.feats.lastStars,12)
  const snapshot=structuredClone(checkpoint)
  const retry=run({checkpoint,seed,hz})
  assert.equal(retry.r.feats.clean,false)
  retry.advance(2100,true)
  assert.equal(retry.r.score,416)
  assert.equal(retry.r.feats.points,6460)
  assert.equal(retry.r.feats.lastStars,24)
  assert(retry.r.feats.perfectFinish)
  assert.deepEqual(checkpoint,snapshot,'replaying must not mutate the saved rewards')
}

// A second run can beat the score even after a 416-star win. Take one-lane
// turns in the arenas only 280 ms before the snowball's collision window.
{
  const {r,advance}=run({late:true})
  advance(2100,true)
  assert.equal(r.score,416)
  assert(r.feats.clean&&r.feats.perfectFinish)
  assert(r.feats.near>0)
  assert.equal(r.feats.points,6960+100*r.feats.near)
}

// A clean route through the first eight hits followed by no input: shields
// absorb both collisions. The runner misses the final 24 stars and bonus.
{
  const {r,advance}=run()
  advance(1992,true)
  advance(2100)
  assert.equal(r.d,2100)
  assert.equal(r.score,392)
  assert.equal(r.feats.points,3920+1900+500)
  assert.equal(r.feats.clean,true)
  assert.equal(r.feats.lastStars,0)
  assert.equal(r.feats.perfectFinish,false)
}

// The pickup cylinder extends 1.12 m ahead of the checkpoint.
{
  const {r,advance}=run()
  advance(3)
  assert.equal(r.score,1)
  r.savePoint(3)
  const retry=run({checkpoint:r.checkpoint})
  retry.advance(5)
  assert.equal(retry.r.score,1)
  assert.equal(retry.r.feats.points,10)
  assert.equal(retry.r.feats.combo,1)
}
console.log('Late dodges, interrupted streaks, clean and perfect finishes, training and checkpoint scoring passed.')
