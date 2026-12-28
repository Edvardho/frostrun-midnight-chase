import assert from 'node:assert/strict'
import {Chase,chaseTrack,CHASE_GOAL} from '../src/chase.js'
import {CHAPTERS,ROADS} from '../src/chapters.js'
import {season,secretGate,countToys,owns,levelOf,EVENTS,LOOKS,TOYS} from '../src/secrets.js'

const memory=new Map()
const open=()=>season(key=>memory.get(key),(key,value)=>memory.set(key,value))
const city=open()
const ordinary=['mall','fair','sewer']
let wins=0,losses=0

// Drive the actual simulation. A branch replaces future rows, so look up
// the current row on every frame. Leave its trail only after the fourth star.
function play(service,seed,roads=ordinary,{checkpoint=null,training=false,replay=false,idle=Infinity,take=true}={}){
  const label=seed+' '+roads.join('/')+' from '+(checkpoint?.d??0)
  const before=structuredClone(checkpoint)
  const events=[],toys=[],gold=[]
  const r=new Chase((name,target)=>{
    service.event(r,name,target)
    if(name==='spectacle'){
      assert(r.d>=target.start&&r.d<target.end,label)
      events.push(target.id)
    }
    if(name==='treasure'){
      assert(target.entered&&target.taken,label)
      assert(r.d>=target.at+5&&r.d<target.at+6,label)
      assert.equal(target.road,ROADS[Math.floor(target.id/4)],label)
      toys.push(target.id)
      if(target.golden){
        assert.equal(target.road,'sewer',label)
        assert.deepEqual(r.secrets.gold,{start:target.at+5,end:target.at+77},label)
        assert(r.magnet>=72/r.speed,label)
        gold.push(target.id)
      }
    }
    if(r.d<idle&&['hit','slip','shield','push','lose'].includes(name))assert.fail(label+' '+name+' at '+r.d)
  },seed,checkpoint)
  r.training=training
  service.begin(r,replay)
  const initialLevel=r.townLevel
  let i=r.path.findIndex(row=>row.at>=r.d),jumped=false
  while(!r.done&&r.time<210){
    const row=r.path[i]
    if(row&&r.d<idle){
      const gap=row.at-r.d
      const lane=row.fork?ROADS.indexOf(roads[row.fork-1])-1:row.lane
      const gate=take&&r.secrets?.gates.at(-1)
      if(gate&&r.d>=gate.at-5&&r.d<gate.at){
        if(gate.lane!==r.lane)r.move(Math.sign(gate.lane-r.lane))
      }else if(gap<=10&&lane!==r.lane)r.move(Math.sign(lane-r.lane))
      if(row.jump&&!jumped&&gap/r.speed<=.43){r.move(0);jumped=true}
      if(gap<=0){i++;jumped=false}
    }
    r.tick(1/(seed%2?90:120))
  }
  assert(r.done,label)
  assert.deepEqual(checkpoint,before,'Retry mutated the checkpoint. '+label)
  if(idle<Infinity){
    losses++
    assert(r.d<CHASE_GOAL,label)
  }else{
    wins++
    assert.deepEqual(r.routes,roads,label)
    assert.deepEqual([r.d,r.lives,r.defeated,r.clockCount,r.clears],[CHASE_GOAL,3,2,9,8],label)
    if(!checkpoint)assert.equal(r.score,416,label)
    if(!training&&take){
      assert.equal(r.secrets.gates.length,3,label)
      for(const gate of r.secrets.gates)assert(gate.entered&&gate.taken,label+' '+gate.road+' '+gate.at)
    }
  }
  return {r,events,toys,gold,initialLevel}
}

assert.equal(TOYS.length,12)
assert.deepEqual(LOOKS.map(([,n])=>n),[0,2,4,7,10,12])
assert.equal(city.wear(1),false)
assert.equal(city.wear(-1),false)
assert.equal(city.wear(1.5),false)
assert.equal(city.wear(LOOKS.length),false)
const book=[
  [ordinary,'rain'],
  [ordinary,'cart'],
  [['sewer','mall','fair'],'aurora'],
  [['sewer','fair','mall'],'duck'],
  [ordinary,'train'],
  [['fair','sewer','mall'],'mirror'],
  [ordinary,'tree']
]
const stages=[0,1,2,3,3,4,4,4,4,4,5]
const seen=new Set()
let look=0
for(let n=0;n<10;n++){
  const [roads,event]=book[n]??[ordinary,n===9?'cart':null]
  // Two real losses before the fork. An unseen event must still be queued
  // for the next run and the square must keep growing on a losing streak.
  const lost=n===7||n===8
  const {r,events,toys,gold,initialLevel}=play(city,42+n,roads,{idle:lost?0:Infinity,replay:n===1})
  assert.equal(initialLevel,stages[n])
  assert.equal(r.look,look)
  assert.equal(r.townLevel,stages[n+1])
  assert.equal(r.secrets.levelUp,stages[n+1]>stages[n]?stages[n+1]:undefined)
  assert.deepEqual(events,event?[event]:[])
  if(event)seen.add(event)
  const profile=city.sync()
  assert.equal(profile.plays,n+1)
  assert.equal(profile.starts,n+1)
  assert.equal(profile.replays,n===0?0:1)
  assert.equal(profile.wins,Math.min(n+1,7)+(n===9?1:0))
  assert.equal(levelOf(profile.plays),stages[n+1])
  assert.equal(countToys(profile.mask),Math.min(12,3*(n+1)))
  if(n<4){
    assert.deepEqual(toys,roads.map(road=>4*ROADS.indexOf(road)+n))
    assert.deepEqual(r.secrets.newToys,toys)
  }else assert.deepEqual(r.secrets.newToys,[])
  assert.deepEqual(gold,n>=4&&!lost?[11]:[])
  for(const [id,[,required]] of LOOKS.entries()){
    const available=required<=countToys(profile.mask)
    assert.equal(owns(profile,id),available)
    assert.equal(city.wear(id),available)
    if(available)look=id
  }
  assert.deepEqual(open().sync(),city.sync())
}
assert.deepEqual(seen,new Set(Object.keys(EVENTS)))
assert.equal(seen.size,7)
assert.equal(city.sync().mask,4095)
assert.equal(city.sync().look,5)
assert.equal(city.sync().shows,8)

// Training is a read-only visitor, even when it reaches the finish.
const prior=structuredClone(city.sync())
const practice=play(city,42,ordinary,{training:true})
assert.equal(practice.r.secrets,undefined)
assert.deepEqual(practice.events,[])
assert.deepEqual(practice.toys,[])
assert.deepEqual(city.sync(),prior)

// Match main.js when localStorage is blocked. The in-memory profile must
// continue to work and checkpoint retries must not pay out a second time.
const offline=season(()=>null,()=>{})
const failed=play(offline,14,ordinary,{idle:1650})
assert.equal(failed.r.checkpoint.d,1501)
assert.deepEqual(failed.toys,[0,4,8])
const before=structuredClone(offline.sync())
assert.deepEqual([before.starts,before.plays,before.wins,before.shows],[1,1,0,1])
assert.equal(offline.wear(1),true)
let checkpoint=failed.r.checkpoint
for(let attempt=0;attempt<2;attempt++){
  const again=play(offline,14,ordinary,{checkpoint,idle:attempt===0?1650:Infinity})
  checkpoint=again.r.checkpoint
  const p=offline.sync()
  assert.deepEqual([p.starts,p.plays,p.wins,p.shows,p.look],[1,1,attempt,1,1])
  assert.equal(p.mask,before.mask)
  assert.deepEqual(p.visits,before.visits)
  assert.deepEqual(again.r.secrets.newToys,[0,4,8])
  assert.deepEqual(again.toys,[8])
  assert.deepEqual(again.events,[])
}

// Simply following the stars bypasses every cache and must not unlock an
// outfit. A broken or stale save cannot hand out the gold costume either.
const missed=season(()=>'{bad json',()=>{})
const noDetours=play(missed,42,ordinary,{take:false})
assert.equal(missed.sync().mask,0)
assert.deepEqual(noDetours.toys,[])
assert(noDetours.r.secrets.gates.every(g=>g.entered===false&&!g.taken))
assert.equal(noDetours.r.secrets.missed.at,noDetours.r.secrets.gates[0].at)
assert.equal(season(()=>'{"mask":1,"look":5}',()=>{}).sync().look,0)

// Across these six seeds every road sees all six first-chapter layouts
// and all four layouts in each of the next two chapters.
for(const road of ROADS)for(const seed of [0,13,26,39,52,65]){
  const trial=season(()=>null,()=>{})
  const {toys}=play(trial,seed,[road,road,road])
  assert.deepEqual(toys,[0,1,2].map(n=>4*ROADS.indexOf(road)+n))
}
console.log(wins+' wins, '+losses+' losses. All 7 events, 12 toys, outfits, town levels, gold, retries and training passed.')

// Test each distinct gate seen on 256 seeds per district. Wait a quarter
// second for the direction cue before turning. Match advanceFrame substeps.
const examples=new Map()
for(const road of ROADS)for(let seed=0;seed<256;seed++){
  const routes=[road,road,road],r={...chaseTrack(seed,routes),routes}
  for(const [i,c] of CHAPTERS.entries()){
    const g=secretGate(r,i,4095)
    const key=road+i+'-'+g.lane+'-'+g.at+'-'+r.path.filter(o=>o.at>c.start&&o.at<c.end).map(o=>o.lane+(o.jump?'j':'')).join(',')
    if(!examples.has(key))examples.set(key,{i,seed,routes})
  }
}
let min=Infinity,checked=0
for(const {i,seed,routes} of examples.values())for(const frame of [1/60,.08]){
  const c=CHAPTERS[i],checkpoint={d:i===0?c.start-5:c.start+6,score:0,streak:0,bat:false,defeated:i===0?0:1,routes:routes.slice(0,i+1)}
  const r=new Chase(()=>{},seed,checkpoint)
  const g=secretGate(r,i,4095)
  r.secrets={gates:[g],event:!i&&routes[i]==='mall'?{id:'cart',start:319,end:412}:null}
  const rows=r.path.filter(p=>p.at>c.start&&p.at<=c.end)
  let k=0,jumped=false,cue,decision
  while(!r.done&&r.d<rows.at(-1).at+6&&r.time<30){
    const row=rows[k]
    if(row){
      const gap=row.at-r.d
      if(!cue&&g.at-r.d<=7.5)cue=r.time
      if(cue&&!decision&&r.d>=g.at){decision=r.time-cue;min=Math.min(min,decision)}
      const get=cue&&r.d<g.at&&r.time-cue>=.25
      const lane=get?g.lane:row.lane
      if((get||gap<=10)&&lane!==r.lane)r.move(Math.sign(lane-r.lane))
      if(row.jump&&!jumped&&gap/r.speed<=.475){r.move(0);jumped=true}
      if(gap<=0){k++;jumped=false}
    }
    const substeps=Math.ceil(frame*100)
    for(let j=0;j<substeps;j++)r.tick(frame/substeps)
  }
  checked++
  assert(decision>.6,'No time to read the direction cue')
  assert.deepEqual([g.taken,r.score,r.lives,r.clockCount,r.clears],[true,60,3,3,i===1?0:4],
    routes[i]+' '+seed+' at '+g.at+' m with frame '+frame)
}
console.log(checked+' gate approaches at 60 and 12.5 fps, shortest cue '+min.toFixed(2)+' s. No losses, missed stars, clocks or waves.')

