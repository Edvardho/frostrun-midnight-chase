import assert from 'node:assert/strict'
import {Chase, chaseTrack} from '../src/chase.js'
import {dayTrack} from '../src/chase-ui.js'
import {CHAPTERS, flipAt} from '../src/chapters.js'

// Each chapter has fifteen marked rows. The last row of the previous city
// section can sit exactly on the start, so exclude it from the signature.
const rowsOf=(track,chapter)=>track.path.filter(p=>p.at>chapter.start&&p.at<=chapter.end)
const examples=new Map(), joint=new Set()
const rhythms=CHAPTERS.map(()=>new Set())
let previous
for(let i=0;i<365;i++){
  const {seed}=dayTrack(new Date(2026,11,27+i,12))
  const track=chaseTrack(seed)
  const pattern=CHAPTERS.map((chapter,j)=>{
    const rows=rowsOf(track,chapter)
    assert.equal(rows.length,15)
    assert.equal(track.clocks.filter(c=>c.chapter===chapter.id).length,3)
    const waves=track.pulses.filter(p=>p.chapter===chapter.id)
    assert.equal(waves.length,j===1?0:4)
    for(let k=1;k<waves.length;k++)assert(waves[k].at-waves[k-1].at>=40)
    const jumps=rows.map(row=>Number(row.jump)).join('')
    assert.notEqual(jumps,previous?.[j],'Repeated jump rhythm on day '+i+' in '+chapter.name)
    rhythms[j].add(jumps)
    const key=chapter.id+':'+jumps+':'+rows.map(row=>row.lane).join(',')
    if(!examples.has(key))examples.set(key,{chapter,seed})
    return jumps
  })
  joint.add(pattern.join('/'))
  previous=pattern
}
assert.deepEqual(rhythms.map(set=>set.size),[6,4,4])
assert.equal(joint.size,96)
assert.equal(examples.size,28) // every pattern in both directions
const reference=chaseTrack(42)
assert.deepEqual(reference.pulses.map(p=>p.at),[342,402,502,542,1535,1595,1675,1735])
assert.deepEqual(reference.clocks.map(c=>c.at),[387,467,567,860,980,1100,1560,1660,1760])

// Follow the stars with normal moves. Start just before the first star in
// each section, without relying on an earlier bat, shield or magnet.
for(const {chapter,seed} of examples.values()){
  for(const frame of [1/60,.08]){
    const {id,start,name}=chapter
    const checkpoint={d:id===1?start-5:start+6,score:0,streak:0,bat:false,defeated:id===1?0:1}
    const r=new Chase(()=>{},seed,checkpoint)
    const rows=rowsOf(r,chapter)
    let i=0,jumped=false
    while(!r.done&&r.d<rows.at(-1).at+6&&r.time<30){
      const row=rows[i]
      if(row){
        const gap=row.at-r.d
        if(gap<=10&&row.lane!==r.lane){
          assert([0,1].includes(flipAt(r.d)),'Forced turn while rotating')
          assert.equal(Math.abs(row.lane-r.lane),1)
          r.move(row.lane-r.lane)
        }
        if(row.jump&&!jumped&&gap/r.speed<=.475){
          r.move(0)
          jumped=true
        }
        if(gap<=0){i++;jumped=false}
      }
      const substeps=Math.ceil(frame*100)
      for(let j=0;j<substeps;j++)r.tick(frame/substeps)
    }
    assert.deepEqual([r.lives,r.score,r.clockCount,r.shields,r.clears],
      [3,60,3,1,id===2?0:4],name+' on '+seed+' with frame '+frame)
  }
}
console.log('365 daily courses, 96 chapter combinations, no consecutive repeated jump rhythms.')
console.log('All 28 mirrored paths cleared at 60 and 12.5 fps with every star, wave and clock.')
