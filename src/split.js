import {LANE} from './race.js'

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export const span=20
// Three lane-width strips meet on the stop line. They separate faster
// than they widen, leaving two triangular islands for snow and streetlights.
export const roadX=s=>LANE+(17-LANE)*smooth(s/span)*(1+.74*(1-smooth(s/span)))
export const roadWidth=s=>LANE/2+(4.41-LANE/2)*smooth((s-1.6)/13.4)
export const roadY=s=>-3.2*smooth((s-1)/18)
export const center=(side,s)=>side*roadX(s)
export const level=(side,s)=>side===1?roadY(s):0


// In local gameplay coordinates the runner is near z=0. Translate the
// street back by the distance already covered along the selected bend.
const spread=s=>smooth(s/13)
const offset=(side,s)=>center(side,s)-side*LANE*(1-spread(s))
export function intersection(delta,side){
  if(delta>32)return null
  const x=offset(side,delta),y=level(side,delta)
  const dx=offset(side,delta+2)-offset(side,delta-2)
  const yaw=Math.atan2(dx,4)*smooth(delta/2.5)
  return {x,y,side,delta,yaw}
}
export function localX(path,s,x){
  const u=spread(s)
  return center(path.side,s)+x*u-path.x
}
export function localY(path,s){
  return level(path.side,s)-path.y
}
export function onRoad(path,position){
  const s=path.delta-position.z
  if(s<0)return
  position.x=localX(path,s,position.x)
  position.y+=localY(path,s)
}
