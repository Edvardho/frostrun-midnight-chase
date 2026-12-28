import {makeView} from '../src/view.js'
import {makeAudio} from '../src/audio.js'
import {anomaly} from './space.js'
import {Loop,chapter,goal} from './track.js'

const el=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'), panel=el('panel')
const audio=makeAudio(true), signal=el('signal')
const touch=matchMedia('(pointer:coarse)').matches
let calm=matchMedia('(prefers-reduced-motion: reduce)').matches
let sound=true,mode='boot',view,r,last,elapsed=0,frameId,notice='',color='',until=0,pointer
el('tips').textContent=touch?'Свайп вбок — манёвр   ·   Касание — прыжок':'← →   Манёвр      ·      Пробел   Прыжок      ·      Esc   Пауза'
function hint(msg,duration,tone=''){
  notice=msg
  color=tone
  until=r.time+duration
}
function onEvent(action,target){
  const voice=action==='win'&&r.keys<3?'breakaway':({push:'swing',clear:'bell',clock:'magnet'}[action]||target?.hitSound||action)
  audio.play(voice,r.streak)
  if(action==='coin')view.burst(r.x,target.y,-.25,'coin',7)
  if(action==='clock'){
    hint(r.keys===3?'Петля снята!':'Часы летят в Хватуна!',1.15,'ok')
    view.burst(r.x,1.3,0,'coin',24)
  }
  if(action==='clear')hint('Чистый прыжок!',.87,'ok')
  if(action==='push')hint('Снесло на вираже!',.88,'warn')
  if(action==='hit'||action==='slip'){
    hint('Удар! Беги дальше',.78,'warn')
    view.burst(r.x,.5,0,'snow',18)
  }
}
function hud(){
  const {d,keys,score,time}=r
  el('keys').textContent=keys+' / 3'
  el('gold').textContent=score
  el('metres').textContent=Math.floor(d)+' м'
  el('fill').style.transform='scaleX('+d/goal+')'
  const wave=r.waves.find(w=>w.warning&&!w.done)
  let tip='',tone=''
  if(wave){
    const side=wave.side===1?'Снос вправо →':'← Снос влево'
    const ready=wave.at-d<7.6
    tip=ready?'↑  Прыгай!':side
    tone=ready?'go':'warn'
  }else if(time<until){
    tip=notice;tone=color
  }else if(d<22)tip='Лови часы на дороге!'
  else if(d>=106&&d<136)tip=calm?'Вторая петля!':'Держись! Сейчас переворот'
  else if(d>=136&&d<152)tip=calm?'Веди героя по звёздам':'Влево по экрану — всё ещё влево'
  else if(d>199&&d<221&&!calm)tip='Возвращаемся на землю!'
  else if(d>=228&&d<240)tip='Последний виток!'
  if(tip!==signal.textContent)signal.textContent=tip
  signal.dataset.tone=tone
}
function state(next){
  mode=document.body.dataset.state=next
  pointer=null
  last=undefined
  const pause=mode==='paused',end=mode==='end'
  audio.setMode(mode==='finish'||end?'end':mode)
  el('actions').hidden=!(end||pause||mode==='menu')
  panel.hidden=!pause&&!end
  el('restart').hidden=!pause
  el('calm').setAttribute('aria-pressed',String(calm))
  el('go').querySelector('span').textContent=end?'Ещё раз':pause?'Продолжить':'Играть'
  if(pause||end){
    panel.querySelector('h2').textContent=pause?'Пауза':r.keys===3?'Петля снята!':'Ещё виток?'
    panel.querySelector('p').textContent='Часы '+r.keys+' из 3   ·   Прыжки через волны '+r.jumps+' из 4   ·   Столкновения '+r.bumps
  }
  el('tips').hidden=mode==='finish'||mode==='end'||mode==='boot'
}
function start(){
  if(!view||mode==='finish')return
  audio.unlock()
  if(mode!=='paused'){
    r=new Loop(onEvent,calm)
    elapsed=until=0
    view.reset()
    audio.setRacePhase(0,0)
  }
  state('run')
  hud()
}
function pause(){
  if(mode==='run')state('paused')
  else if(mode==='paused')start()
}
function steer(move){
  if(mode!=='run')return
  if(move==='down')r.dive()
  else r.steer(move)
}
el('go').onclick=start
el('pause').onclick=pause
el('restart').onclick=()=>{state('menu');start()}
el('sound').onclick=()=>{
  sound=!sound
  audio.setEnabled(sound)
  el('sound').setAttribute('aria-pressed',String(sound))
  el('sound').querySelector('use').setAttribute('href',sound?'#horn':'#quiet')
  if(sound){audio.unlock();audio.play('bell')}
}
el('calm').onclick=()=>{
  calm=!calm
  r.calm=calm
  el('calm').setAttribute('aria-pressed',String(calm))
  render(0)
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  const key=e.code
  if((key==='Space'||key==='Enter')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&mode!=='run')return
  if(key==='KeyM')el('sound').click()
  else if(key==='Escape'||key==='KeyP')pause()
  else if((key==='Space'||key==='Enter')&&mode!=='run')start()
  else{
    const move={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,Space:0,KeyW:0,ArrowUp:0,KeyS:'down',ArrowDown:'down'}[key]
    if(move===undefined)return
    steer(move)
  }
  e.preventDefault()
})
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||mode!=='run')return
  canvas.setPointerCapture(e.pointerId)
  pointer=e
})
function swipe(e,release){
  if(!pointer||e.pointerId!==pointer.pointerId)return
  const x=e.clientX-pointer.clientX,y=e.clientY-pointer.clientY
  const moved=Math.max(Math.abs(x),Math.abs(y))>Math.max(14,.04*Math.min(innerWidth,innerHeight))
  if(!moved&&!release)return
  pointer=null
  steer(!moved?0:Math.abs(x)>Math.abs(y)?Math.sign(x):y>0?'down':0)
}
canvas.onpointerup=e=>swipe(e,true)
canvas.onpointermove=e=>swipe(e,false)
canvas.onpointercancel=()=>{pointer=null}
function suspend(){if(mode==='run')pause()}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
window.addEventListener('resize',()=>{if(view){view.resize();render(0)}})
function render(dt){
  view.draw(r,dt,mode==='finish'||mode==='end'?'finish':'run',elapsed)
}
function advance(dt){
  if(mode==='menu'){
    if(calm)return
    r.time+=dt*.69
    render(dt)
  }else if(mode==='run'){
    const section=chapter(r.d)
    const n=Math.ceil(dt*120)
    for(let i=0;i<n&&!r.done;i++)r.tick(dt/n)
    if(section!==chapter(r.d))audio.play('duel')
    audio.setRacePhase(r.d/goal,r.d>324?0:chapter(r.d))
    hud()
    if(r.done)state(r.keys===3?'finish':'end')
    render(dt)
  }else if(mode==='finish'){
    elapsed+=dt
    render(dt)
    if(elapsed>2.66)state('end')
  }
}
function loop(t){
  const dt=last===undefined?0:Math.min(.075,Math.max(0,(t-last)/1000))
  last=t
  advance(dt)
  frameId=requestAnimationFrame(loop)
}
function fail(){
  cancelAnimationFrame(frameId)
  state('boot')
  el('loading').hidden=false
  el('loading').textContent='Для игры нужен WebGL 2. Обнови страницу.'
}
canvas.addEventListener('webglcontextlost',fail)
try{
  view=makeView(canvas,{goal,encounter:anomaly})
  r=new Loop(onEvent,calm)
  r.preview=true
  r.step=1.16
  state('menu')
  render(0)
  el('loading').hidden=true
  window.addEventListener('load',()=>render(0),{once:true})
  frameId=requestAnimationFrame(loop)
  if(__TEST__)window.probe={get mode(){return mode},get race(){return r},advance}
}catch(error){fail();console.error(error)}
