import {CHAIN,LANE} from './race.js'
import {flipAt} from './chapters.js'

export const FEAT_POINTS={star:10,near:100,chain:100,clean:500,finish:300}
export const FINISH_STARS=24
const DODGE_SECONDS=.35

// Keep style points separate from the star counter and its healing streak.
export function initFeats(r,checkpoint){
  const saved=checkpoint?.feats
  r.feats={
    points:saved?.points??r.score*FEAT_POINTS.star,
    near:saved?.near??0,chains:saved?.chains??0,
    combo:saved?.combo??0,bestCombo:saved?.bestCombo??0,
    clean:!checkpoint,lastStars:saved?.lastStars??0,perfectFinish:false
  }
  // A magnet or the pickup radius may have collected a star ahead of the
  // checkpoint. Don't pay for that star again on a retry.
  r.featIndex=saved?.index??0
  for(let i=0;i<r.featIndex;i++)r.stars[i].picked=true
  while(r.stars[r.featIndex]?.picked)r.featIndex++
  r.nearThreat=null
}

export function saveFeats(r){
  return {...r.feats,index:r.featIndex}
}

function bonus(r,kind){
  const points=FEAT_POINTS[kind]
  r.feats.points+=points
  r.emit('feat',{kind,points})
}

function canDodge(r){
  const p=flipAt(r.d)
  return !r.immune&&!r.y&&!(p>0&&p<1)&&r.time!==r.pushedAt
}

// Arm only when steering away from the centre of a real collision course.
// The front and rear distances are the same as in Race.tick and Chase.tick.
function approaching(r){
  if(!canDodge(r))return null
  const lane=Math.round(r.x/LANE)
  // A second swipe while already leaving the lane isn't a late dodge.
  if(lane===r.lane||Math.abs(r.x-lane*LANE)>.01||Math.abs(r.velocity)>.01)return null
  const limit=r.speed*DODGE_SECONDS
  for(const h of r.hazards){
    if(h.at-r.d>limit+2)break
    if(h.lane!==lane||h.passed)continue
    const gap=h.at-r.d-h.depth/h.motion
    if(gap<=0||gap>limit)continue
    if(r.bat&&!r.battle&&['robot','blue','yellow'].includes(h.kind))continue
    return {lane,hazard:h,end:h.at+(h.rear??h.depth)/h.motion}
  }
  for(const w of r.waves){
    const gap=w.at-r.d-1.12
    if(gap>limit)break
    if(gap<=0||w.done||w.round&&(w.round!==r.battle?.round||w.round<=r.defeated))continue
    if(w.danger.includes(lane))return {lane,wave:w,end:w.at+1.12}
  }
  return null
}

export function featEvent(r,name,target){
  if(r.training)return
  const f=r.feats
  if(name==='coin'){
    const index=r.stars.indexOf(target,r.featIndex)
    if(index<0)return
    if(index!==r.featIndex)f.combo=0
    r.featIndex=index+1
    f.points+=FEAT_POINTS.star
    if(index>=r.stars.length-FINISH_STARS)f.lastStars++
    f.bestCombo=Math.max(f.bestCombo,++f.combo)
    if(f.combo%CHAIN===0){
      f.chains++
      bonus(r,'chain')
    }
  }else if(name==='lane'){
    if(r.nearThreat?.lane===r.lane)r.nearThreat=null
    r.nearThreat??=approaching(r)
  }else if(name==='hit'||name==='slip'||name==='lose'){
    f.clean=false
    f.combo=0
    r.nearThreat=null
  }else if(name==='shield'||name==='jump'||name==='push'){
    r.nearThreat=null
  }else if(name==='win'){
    f.perfectFinish=f.lastStars===FINISH_STARS
    if(f.clean)f.points+=FEAT_POINTS.clean
    if(f.perfectFinish)f.points+=FEAT_POINTS.finish
  }
}

export function tickFeats(r){
  if(r.training||r.done)return
  // Race.tick still accepts a star up to .54 m behind the runner. A star
  // already travelling to the magnet remains eligible past that point.
  const s=r.stars[r.featIndex]
  if(s&&s.at<r.d-.54&&s.pullAt==null){
    r.feats.combo=0
    r.featIndex++
  }
  const threat=r.nearThreat
  if(!threat)return
  const {hazard,wave,end,lane}=threat
  if(!canDodge(r)||hazard?.contact!=null||hazard?.deflectAt!=null||
    wave?.hit||wave?.round&&wave.round<=r.defeated){
    r.nearThreat=null
  }else if(r.d>end){
    r.nearThreat=null
    if(Math.abs(r.x-lane*LANE)>LANE*.5){
      r.feats.near++
      bonus(r,'near')
    }
  }
}
