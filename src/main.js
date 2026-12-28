import {makeAudio} from './audio.js'
import {makeView,GREETING_DURATION as greeting} from './view.js'
import {Race,GOAL,LANE,MAGNET_SECONDS,CHAIN,freshTrack,parseTrack,track,trackCode} from './race.js'

import {Chase,CHASE_GOAL} from './chase.js'
import {chaseScene} from './chase-view.js'
import {CHAPTERS,ROAD_NAMES,screenSide,FIRST_DUEL} from './chapters.js'
import {season,EVENTS,TOYS} from './secrets.js'
import {townUI} from './town-ui.js'
import {chaseUI} from './chase-ui.js'
const pursuit=typeof __CHASE__!=='undefined'&&__CHASE__
const goal=pursuit?CHASE_GOAL:GOAL
const el=id=>document.getElementById(id)
const useIcon=(button,name)=>el(button).querySelector('use').setAttribute('href','#'+name)
const touch=matchMedia('(pointer:coarse)').matches
const audio=makeAudio(pursuit)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let introAge=greeting
let gl,failed=false,recovery='',restorePending=false,resetPending=false,recoveryTimeout
function move(action){
  // The very first swipe or key still counts, even mid-wave.
  introAge=greeting
  race.move(pursuit?action*screenSide(race):action)
}
function render(dt){
  const progress=introAge/greeting
  el('hud').classList.toggle('waiting',progress<.79)
  if(mode==='town')view.draw(exhibit,dt,mode,0,1)
  else view.draw(race,dt,mode,endTime,progress)
}
const storeKey=key=>'frostrun.'+(pursuit&&key!=='audio'?'chase.':'')+key
function load(key){try{return localStorage.getItem(storeKey(key))}catch{return null}}
function save(key,value){try{localStorage.setItem(storeKey(key),value)}catch{}}
const buildLabel=el('buildInfo').textContent
const pointers=new Map()
let calm=reduced.matches||load('calm')==='on'
let recent=parseTrack(load('track')||'')
let enabled=load('audio')!=='off',best=0
function scoreValue(value){
  const n=Number(value)
  return Number.isSafeInteger(n)&&n>=0?n:0
}
// A stale tab must never replace a better result. Reconcile again when
// simultaneous writes from separate tabs arrive in the opposite order.
function syncBest(value){
  const stored=scoreValue(load('best'))
  best=Math.max(stored,best,scoreValue(value))
  if(best>stored)save('best',best)
  el('best').textContent=best
}
window.addEventListener('storage',e=>{
  if(e.key===storeKey('best')&&e.newValue!=null)syncBest(e.newValue)
})
window.addEventListener('focus',()=>syncBest())
let mode='menu', race, view, last, endTime, cueUntil=0, attempt=0, lesson='',copyNotice
let lastMetres=-1, lastScore=-1, lastLives=0
const hearts=Array.from(document.querySelectorAll('.hearts svg'))
const batButton=el('batButton'), meter=el('magnet').querySelector('i'),chain=el('chain').querySelector('span')
if(touch)batButton.querySelector('span').textContent='Удар'
function swing(){
  if(mode==='run'&&race.bat&&!race.battle){
    if(!race.strike()&&!lesson)hint('Подпусти цель ближе',.55)
    hud()
  }
}
batButton.onclick=swing
const scoreIcon=document.querySelector('.score svg')
for(let i=0;i<78;i++){
  const node=document.createElement('i'), size=Math.random()*4+1
  node.style.cssText='width:'+size+'px;height:'+size+'px;left:'+Math.random()*110+
    '%;opacity:'+(Math.random()*.56+.2)+';animation-duration:'+(15-size*1.72)+
    's;animation-delay:-'+Math.random()*16+'s'
  el('snow').appendChild(node)
}

function audioStatus(){
  useIcon('speaker',enabled?'sound':'mute')
  el('speaker').setAttribute('aria-label',enabled?'Выключить звук':'Включить звук')
  audio.setEnabled(enabled)
}
function soundToggle(){
  audio.unlock()
  enabled=!enabled
  audioStatus()
  save('audio',enabled?'on':'off')
  audio.play('click')
}
function state(next){
  mode=next
  pointers.clear()
  el('game').dataset.mode=mode
  const menu=['menu','guide','drills','unsupported','error','tracks'].includes(mode)
  const result=mode==='won'||mode==='lost'||mode==='trained'
  const details=result||mode==='paused'
  const visiting=mode==='town'
  const dialog=details||menu&&mode!=='menu'
  el('menu').hidden=!menu
  el('view').hidden=menu
  el('hud').hidden=menu||dialog||mode==='finish'||visiting
  el('hud').inert=mode!=='run'
  el('menu').inert=mode!=='menu'
  el('veil').hidden=!dialog
  el('cue').hidden=mode!=='run'||race.time>=cueUntil
  el('tint').hidden=true
  if(mode==='menu')syncBest()
  townScreen?.screen(mode,race)
  audio.setMode(mode==='run'?'run':mode==='paused'?'paused':menu?'menu':'end')
  if(!dialog){if(pursuit)showChase.screen(mode,race);return}
  el('heading').textContent={drills:'Выбери участок',trained:'Бой выигран!',guide:'Как играть',tracks:'Код трассы',paused:'Пауза',won:'Подарок твой!',lost:race?.escaped?'Хватун сбежал!':'Забег окончен',
    error:'Ошибка запуска',unsupported:'Нужен WebGL 2'}[mode]
  el('guide').hidden=mode!=='guide'
  el('closeHelp').hidden=mode!=='guide'&&mode!=='tracks'
  el('trackEntry').hidden=mode!=='tracks'
  el('result').hidden=!result&&mode!=='unsupported'&&mode!=='error'
  el('home').hidden=!details&&mode!=='error'
  el('alternate').hidden=el('details').hidden=!details
  if(details){
    clearTimeout(copyNotice)
    el('buildInfo').textContent=buildLabel
    el('trackCode').textContent=trackCode(race.seed)
    el('alternate').textContent=result?'Новая трасса':'Повторить трассу'
  }
  el('action').querySelector('span').textContent=result?'Повторить':mode==='paused'?'Продолжить':
    mode==='unsupported'?'В меню':mode==='error'?'Обновить':'Играть'
  useIcon('action',result||mode==='error'?'again':'play')
  if(result)el('result').innerHTML=Math.floor(race.d)+' м &nbsp; · &nbsp; <svg><use href="#star"/></svg> '+race.score+' из '+race.stars.length
  if(result&&race.training){
    el('heading').textContent=mode==='trained'?'Бой выигран!':'Попробуй ещё!'
    el('result').textContent='Попаданий '+race.hits+' из '+race.battles[0].need
    el('action').querySelector('span').textContent=mode==='trained'?'В погоню':'Снова в бой'
    el('alternate').textContent=mode==='trained'?'Ещё бой':'В погоню'
    el('details').hidden=true
  }else if(mode==='lost'&&race.checkpoint){
    el('action').querySelector('span').textContent=race.battle?'Снова в бой':'Продолжить'
    el('alternate').textContent='С начала'
    if(race.escaped)el('result').textContent='Попаданий '+race.hits+' из '+race.battle.need
  }else if(mode==='paused'&&race.training){
    el('details').hidden=true
    el('alternate').textContent='Бой с начала'
  }
  if(mode==='unsupported')el('result').textContent='Открой игру в браузере с включённым аппаратным ускорением.'
  if(mode==='error')el('result').textContent='Не удалось отрисовать игру. Обнови страницу или открой её в другом браузере.'
  if(mode==='guide')el('guide').scrollTop=0
  if(pursuit)showChase.screen(mode,race)
}
function tracks(prefill=''){
  const input=el('trackInput')
  recent=parseTrack(load('track')||'')??recent
  input.value=prefill
  input.removeAttribute('aria-invalid')
  el('trackError').hidden=true
  el('recent').hidden=recent==null
  if(recent!=null)el('recent').querySelector('span').textContent=trackCode(recent)
  state('tracks')
  if(!touch)input.focus()
}
async function copyCode(){
  const id=trackCode(race.seed)
  let message
  try{
    await navigator.clipboard.writeText(id)
    message='Код скопирован'
  }catch{message='Код трассы '+id}
  clearTimeout(copyNotice)
  el('buildInfo').textContent=message
  copyNotice=setTimeout(()=>el('buildInfo').textContent=buildLabel,1450)
}
function hint(text,duration){
  lesson=''
  el('cue').textContent=text
  el('cue').hidden=false
  cueUntil=race.time+duration
}
// Re-evaluate the *destination* lane as soon as the player swipes. Allow
// enough distance for a second gesture before the barrier on either side.
function tutor(){
  if(attempt!==1||mode!=='run')return
  const {d,lane,y}=race
  let next=''
  if(d>=11&&d<22&&lane!==-1){
    next=lane===1?'Дважды влево':touch?'Смахни влево':'←  Уклоняйся влево'
  }else if(d>=30&&d<45){
    if(lane===0)next=touch?'Смахни вбок от коробок':'←  Обойди коробки  →'
    else if(d>=39&&y===0&&race.time-race.landedAt>.2)next=touch?'Смахни вверх для прыжка':'↑  Перепрыгни барьер'
  }
  if(next!==lesson){
    if(next)hint(next,2)
    else {cueUntil=0;el('cue').hidden=true}
    lesson=next
  }
}
function animate(node,cssClass){
  node.classList.remove(cssClass)
  void node.offsetWidth
  node.classList.add(cssClass)
}
function onEvent(action,target){
  if(action==='checkpoint'&&race.training)return
  if(pursuit)city.event(race,action,target)
  const sound=action==='win'&&pursuit?'midnight':action==='countdown'?'bell':
    action==='shield'?action:action==='fork'?target.road:target?.hitSound||action
  audio.play(sound,race.streak)
  if(pursuit&&race.daily&&['checkpoint','clock','clear','win','lose'].includes(action))showChase.remember(race)
  if(action==='coin'){
    if(target.pullAt!=null)view.burst(race.x,race.y+1.1,-.2,'coin',10)
    else view.burst(target.fork?race.x:target.lane*LANE,target.y,race.d-target.at,'coin',9)
    animate(scoreIcon,'pop')
    if(!race.training&&race.score>best)syncBest(race.score)
  }else if(action==='spectacle'){
    showChase.notify(race,EVENTS[target.id],'reserve',2)
  }else if(action==='treasure'){
    view.burst(race.x,1.3,0,'win',reduced.matches?7:29)
    showChase.notify(race,target.golden?'Золотой путь · Магнит!':target.repeat?TOYS[target.id]+' уже на ёлке':target.id===11?'Золотая утка! Путь открыт':TOYS[target.id]+' · На ёлку!','reserve',2.2)
  }else if(action==='fluster'){
    if(!race.calm)showChase.notify(race,'«Да как ты всё обходишь?!»','gold',1.45)
  }else if(action==='theft')hint(race.secrets?.tease?'«Я уже праздную победу!»':race.secrets?.helmet?'«В этот раз я в шлеме!»':race.daily?'Финиш  ·  9 часов  ·  8 волн':'«В полночь время остановится!»',1.08)
  else if(action==='fork')hint(race.secrets?.duck?'«Снова в тоннель? Я так и знал!»':ROAD_NAMES[target.road],1.55)
  else if(action==='chapter'&&race.d<target.end-15){
    const second=race.calm?'Забери часы у Хватуна!':'Переворот впереди!'
    hint(['','Перепрыгни розовую волну!',second,'Спираль! Следуй за звёздами'][target.id],2)
  }
  else if(action==='clear'){
    if(race.clears%4===0){
      audio.play('charge')
      showChase.notify(race,'+1 запасной снежок','reserve',1.72)
    }
    hint(race.clears%4?'Волна пройдена!  '+race.clears%4+'/4':'Четыре волны!',.82)
  }
  else if(action==='feat')showChase.notify(race,(target.kind==='near'?'В последний миг!':'Серия ×20')+'  +'+target.points)
  else if(action==='rescueShot')showChase.notify(race,'Запасной бросок!','reserve',1.25)
  else if(action==='push')hint('Снос! Меняй полосу',.7)
  else if(action==='flip')hint(target.returning?'Возвращаемся на землю!':'Переворот! Управление прежнее',2.4)
  else if(action==='clock'){
    hint(race.clockCount%3?'Часы летят в Хватуна!':'Щит! Один удар без урона',1.17)
    view.burst(race.x,1.3,-.24,'coin',15)
  }else if(action==='shield'){
    view.burst(race.x,1.04,-.2,'snow',28)
    hint('Щит спас сердце!',.92)
  }
  else if(action==='storm')hint('Пурга! Уходи с красной полосы',2.45)
  else if(action==='duel')hint(target.round===1?'Лови снежки в кольцах! Герой бросит сам':'Двойной залп! Уходи с красных полос',3.3)
  else if(action==='breakaway')hint(race.training?'Прямо в цель!':'Хватун отступает! В погоню!',2.25)
  else if(action==='rescued')hint(race.feats.lastStars||race.d>=2000?'Хватун побеждён! К Деду Морозу!':'Хватун побеждён! 24 звезды дадут +300',2.93)
  else if(action==='throw')view.burst(race.x,1,0,'snow',16)
  else if(action==='bat'||action==='magnet'){
    view.burst(race.x,race.y+1,-.64,'coin',22)
    if(action==='magnet')hint('Магнит на '+MAGNET_SECONDS+' секунд',.94)
    else hint(touch?'Бита! Автоудар или кнопка':'Бита! Автоудар или F',1.05)
  }else if(action==='swing'){
    cueUntil=race.time
  }else if(action==='smash'){
    const y=target.kind==='robot'?.66:1.19
    view.burst(target.lane*LANE,y,target.impactZ,'win',13)
    view.burst(target.lane*LANE,y,target.impactZ,'coin',9)
  }else if(action==='heal'){
    hint('Серия из '+CHAIN+' звёзд!  +1 ♥',1.16)
  }else if(action==='hit'||action==='slip'){
    el('tint').hidden=true
    void el('tint').offsetWidth
    el('tint').hidden=false
    if(action==='slip'){
      view.burst(race.x,.08,0,'snow',15)
    }else if(target?.deliveryHit)view.burst(target.lane*LANE,target.kind==='robot'?.44:1.04,target.deliveryHit.z,'snow',14)
    else if(target?.kind==='barrier')view.burst(race.x,.73,-.37,'snow',18)
    else if(target?.reaction!=='drift')view.burst(race.x,1,0,'snow',24)
    if(race.lives>0){
      const what=action==='slip'?'Скользко!':target?.reaction==='drift'?'Сугроб!':target?.reaction==='van'?'Фургон!':'Удар!'
      hint(what+'  −1 ♥',.84)
    }
  }else if(action==='land'){
    view.burst(race.x,.14,0,'snow',11)
  }else if(action==='win'||action==='lose'){
    endTime=0
    state(action==='win'?'finish':'crash')
  }
}
function hud(){
  el('hud').classList.toggle('protected',race.immune>0&&race.lives>0)
  if(pursuit){
    showChase.update(race)
    const aim=race.mission
    if(aim?.at&&!race.reminded&&race.d<aim.at&&aim.at-race.d<race.speed*2.7&&
       (!aim.road||race.routes[aim.fork]===aim.road)){
      race.reminded=true
      showChase.notify(race,aim.reminder+' · '+Math.round(aim.at)+' м','reserve',2)
    }
    const wave=mode==='run'&&race.pulses.find(w=>w.warned&&!w.done)
    if(wave){
      const ready=(wave.at-race.d)/race.speed<=.76
      const msg=ready?'↑  Прыгай!':wave.side===1?'Снос вправо  →':'←  Снос влево'
      if(el('cue').textContent!==msg||el('cue').hidden)hint(msg,2)
      el('cue').dataset.tone=ready?'jump':'warning'
    }else delete el('cue').dataset.tone
    audio.setRacePhase(race.d/race.goal,race.battle&&race.battle.round>race.defeated?race.battle.round:0,race.chapter?.id||0)
  }
  batButton.hidden=!race.bat||!!race.battle
  batButton.classList.toggle('ready',!!race.target())
  el('magnet').hidden=!race.magnet
  if(race.magnet)meter.style.transform='scaleX('+race.magnet/MAGNET_SECONDS+')'
  el('chain').hidden=race.lives>=3
  if(race.lives<3 && (lastScore!==race.score||lastLives!==race.lives))chain.textContent=race.streak%CHAIN+'/'+CHAIN
  if(lastMetres!==Math.floor(race.d)){
    lastMetres=Math.floor(race.d)
    el('metres').textContent=lastMetres
    el('progress').style.transform='scaleX('+(race.d/goal)+')'
  }
  if(lastScore!==race.score)el('score').textContent=lastScore=race.score
  if(lastLives!==race.lives){
    lastLives=race.lives
    document.querySelector('.hearts').setAttribute('aria-label','Жизни '+lastLives+' из 3')
    hearts.forEach((heart,i)=>heart.classList.toggle('lost',i>=race.lives))
  }
}
function fail(error){
  if(view&&gl?.isContextLost()&&!el('view').hidden){onLoss();return}
  console.error('FrostRun',error)
  failed=true
  if(recovery){recoveryMessage('failed');return}
  state('error')
}
function prepare(){
  if(failed){state('error');return false}
  if(!view){
    gl=el('view').getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
    if(!gl){state('unsupported');return false}
    view=makeView(el('view'),pursuit?{goal,encounter:chaseScene}:undefined)
  }
  return true
}
// Three rebuilds its GPU resources on webglcontextrestored. Wait for the
// next frame to redraw the frozen pose before exposing the resume control.
function recoveryMessage(stage){
  recovery=stage
  const ready=stage==='ready',broken=stage==='failed'
  el('recoverHeading').textContent=broken?'Сбой графики':ready?'Игра на паузе':'Восстанавливаем изображение'
  el('recoverMessage').textContent=broken?'Не удалось вернуть изображение. Обнови страницу для нового старта.':
    ready?'Изображение восстановлено.':'Забег остановлен. Жизни и бонусы сохранены.'
  el('recoverAction').disabled=!ready&&!broken
  el('recoverAction').textContent=broken?'Обновить':ready?'Продолжить':'Подождите…'
  el('recovery').hidden=false
  el('veil').inert=true
  document.querySelector('nav').inert=true
}
function dismissRecovery(){
  clearTimeout(recoveryTimeout)
  recovery=''
  el('recovery').hidden=true
  el('veil').inert=false
  document.querySelector('nav').inert=false
  audio.interrupt(false)
  last=performance.now()
}
function onLoss(event){
  event?.preventDefault()
  restorePending=false
  if(el('view').hidden||recovery==='waiting')return
  pointers.clear()
  audio.interrupt(true)
  if(mode==='run')state('paused')
  recoveryMessage('waiting')
  clearTimeout(recoveryTimeout)
  recoveryTimeout=setTimeout(()=>{
    if(recovery==='waiting')recoveryMessage('failed')
  },8000)
}
function restoreScene(){
  restorePending=false
  if(!view||gl.isContextLost()||el('view').hidden)return
  if(resetPending){view.reset();resetPending=false}
  else view.resize()
  render(0)
  if(gl.isContextLost()||!view.info.render.calls||gl.getError()!==gl.NO_ERROR){
    recoveryMessage('failed')
    return
  }
  clearTimeout(recoveryTimeout)
  if(mode==='finish'||mode==='crash')recoveryMessage('ready')
  else dismissRecovery() // still paused, or already on the results screen
}
el('view').addEventListener('webglcontextlost',onLoss)
el('view').addEventListener('webglcontextrestored',()=>{
  if(recovery)restorePending=true
})
el('recoverAction').onclick=()=>{
  if(recovery==='failed')location.reload()
  else if(recovery==='ready'){dismissRecovery();audio.unlock()}
}
el('recoverHome').onclick=()=>{
  dismissRecovery()
  menu()
}
function practice(id=0,seed=freshTrack(recent),road='fair'){
  const c=CHAPTERS.find(c=>c.id===id)
  const d=c?c.start+(c.id===1?-1:6):FIRST_DUEL-1
  const routes=CHAPTERS.slice(0,id).map(section=>section===c?road:'fair')
  start(seed,{d,routes,defeated:c&&c.id>1?1:0,score:0,streak:0,bat:false},c||true)
}
const showChase=pursuit?chaseUI({openTracks:()=>tracks(),practice,choose:()=>state('drills'),
  dayRun:day=>start(day.seed,null,false,day),load,save,calm,setCalm:on=>{
    calm=on
    save('calm',on?'on':'off')
    if(mode==='paused'){
      race.calm=calm
      render(0)
    }
  }}):null
const city=pursuit?season(load,save):null
let exhibit,returnTo
function openTown(tab){
  try{
    if(!prepare())return
    returnTo=mode
    // Keep the finished race intact behind the gallery. No simulated
    // finish, points or events are dispatched while browsing.
    exhibit=new Chase(()=>{},0)
    Object.assign(exhibit,{d:goal,training:true,calm})
    exhibit.stars=[]
    exhibit.hazards=[]
    exhibit.pickups=[]
    view.reset()
    state('town')
    const label=returnTo==='menu'?'В погоню':returnTo==='lost'&&race.checkpoint?'Продолжить':'Ещё раз'
    townScreen.visit(exhibit,tab,label)
    render(0)
    last=performance.now()
  }catch(error){fail(error)}
}
function leaveTown(){
  view.reset()
  state(returnTo)
  if(returnTo!=='menu')render(0)
  last=performance.now()
}
function playAfterResult(resultMode){
  const victory=resultMode==='won'
  start(race.seed,victory?null:race.checkpoint,false,race.daily,victory?race.result?.goal:race.mission)
}
const townScreen=pursuit?townUI({season:city,open:openTown,back:leaveTown,
  play:()=>returnTo==='menu'?start():playAfterResult(returnTo)}):null
function start(seed=freshTrack(recent),checkpoint=null,training=false,daily=null,mission=null){
  if(recovery)return
  audio.unlock()
  try{
    if(!prepare())return
    endTime=0
    introAge=attempt===0&&!reduced.matches&&!checkpoint?0:greeting
    race=pursuit?new Chase(onEvent,seed,checkpoint):new Race(onEvent,track(seed))
    race.training=!!training
    if(pursuit){
      city.begin(race,mode==='won'||mode==='town'&&returnTo==='won')
      race.daily=daily
      race.mission=mission
      race.calm=calm
      race.practiceChapter=typeof training==='object'&&training||null
    }
    pointers.clear()
    cueUntil=0
    lesson=''
    state('run')
    hud()
    if(!training){
      recent=seed
      save('track',trackCode(seed))
      attempt++
    }
    resetPending=true
    if(gl.isContextLost()){onLoss();return}
    view.reset()
    resetPending=false
    render(0)
    last=performance.now()
    audio.play('start')
    if(checkpoint&&!training)hint('С отметки '+checkpoint.d+' м',.86)
    else if(mission)showChase.notify(race,mission.title,'reserve',2.8)
  }catch(error){fail(error)}
}
function pause(){
  if(mode!=='run')return
  state('paused')
  audio.play('click')
}
function resume(){
  audio.unlock()
  last=performance.now()
  state('run')
  audio.play('click')
}
function primary(){
  if(mode==='paused')resume()
  else if(mode==='unsupported')state('menu')
  else if(mode==='error')location.reload()
  else if(mode==='tracks'){
    const input=el('trackInput'),seed=parseTrack(input.value)
    if(seed==null){
      el('trackError').hidden=false
      input.setAttribute('aria-invalid','true')
      input.focus()
    }else{
      input.blur()
      start(seed)
    }
  }else if(mode==='trained')start(race.seed)
  else if(mode==='lost'&&race.training)practice(race.practiceChapter?.id,race.seed,race.routes.at(-1))
  else if(mode==='won'||mode==='lost')playAfterResult(mode)
  else if(mode==='menu'||mode==='guide')start()
}
function menu(){
  state('menu')
  audio.play('click')
}
el('speaker').onclick=soundToggle
el('start').onclick=()=>start()
el('tracks').onclick=()=>tracks()
el('recent').onclick=()=>{el('trackInput').value=trackCode(recent);primary()}
el('trackInput').oninput=e=>{
  el('trackError').hidden=true
  e.target.removeAttribute('aria-invalid')
}
el('copyTrack').onclick=copyCode
el('alternate').onclick=()=>{
  if(race.training)return mode==='lost'?start(race.seed):practice(race.practiceChapter?.id,race.seed,race.routes.at(-1))
  if(mode==='paused'||mode==='lost'&&race.checkpoint)start(race.seed,null,false,race.daily,race.mission)
  else start(freshTrack(race.seed))
}
el('how').onclick=()=>{audio.unlock();audio.play('click');state('guide')}
el('hold').onclick=pause
el('action').onclick=primary
el('closeHelp').onclick=el('home').onclick=menu
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||recovery||pursuit&&el('book')?.open)return
  if(e.target===el('trackInput')&&e.code!=='Escape'){
    if(e.key==='Enter'){e.preventDefault();primary()}
    return
  }
  if(e.code==='Space'&&(e.target===el('guide')||e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')))return
  const key=e.code
  if(mode==='town'){
    if(key==='Escape')leaveTown()
    return
  }
  if(e.repeat){
    if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Space'].includes(key))e.preventDefault()
    return
  }
  if(key==='KeyM'){soundToggle();return}
  if(key==='Escape'||key==='KeyP'){
    if(['guide','drills','unsupported','tracks','error'].includes(mode))menu()
    else if(mode==='run')pause()
    else if(mode==='paused')resume()
    return
  }
  if(mode!=='run'){
    if((key==='Space'||key==='Enter') && !(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))){
      e.preventDefault();primary()
    }
    return
  }
  if(key==='KeyF'){e.preventDefault();swing();return}
  if(key==='KeyS'||key==='ArrowDown'){e.preventDefault();race.dive();return}
  const action={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,ArrowUp:0,KeyW:0,Space:0}[key]
  if(action===undefined)return
  e.preventDefault()
  move(action)
})
el('game').addEventListener('pointerdown',e=>{
  if(mode!=='run'||recovery||e.target.closest('button')||e.button!==0)return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  el('game').setPointerCapture(e.pointerId)
})
function swipe(e,ended){
  const pointer=pointers.get(e.pointerId)
  if(mode!=='run'||!pointer||recovery)return
  const x=e.clientX-pointer.x,y=e.clientY-pointer.y
  const threshold=Math.max(16,Math.min(innerWidth,innerHeight)*.042)
  const length=Math.max(Math.abs(x),Math.abs(y))
  if(length>threshold){
    // A diagonal start is common on thumbs. Wait for a clearer direction.
    if(!ended&&length<2*threshold&&Math.abs(Math.abs(x)-Math.abs(y))<threshold*.42)return
    if(Math.abs(x)>Math.abs(y))move(Math.sign(x))
    else if(y<0)move(0)
    else race.dive()
    pointers.delete(e.pointerId)
  }else if(ended){move(0);pointers.delete(e.pointerId)}
}
window.addEventListener('pointermove',e=>swipe(e,false))
window.addEventListener('pointerup',e=>swipe(e,true))
window.addEventListener('pointercancel',e=>pointers.delete(e.pointerId))
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('resize',()=>{
  if(!view||el('view').hidden||recovery)return
  try{view.resize();render(0)}catch(error){fail(error)}
})
function frame(now){
  try{
    if(restorePending)restoreScene()
    else if(!recovery&&gl?.isContextLost()&&!el('view').hidden)onLoss()
    else if(!recovery)advanceFrame(now)
  }catch(error){fail(error)}
  requestAnimationFrame(frame)
}
function advanceFrame(now){
  if(mode==='run'||mode==='finish'||mode==='crash'){
    const dt=Math.max(0,Math.min(.083,(now-last)/1000))
    last=now
    if(mode==='run'){
      const lead=Math.min(dt,greeting-introAge)
      introAge=Math.min(greeting,introAge+lead)
      const hitStop=!reduced.matches&&race.time-race.impactAt<.15
      const advance=(dt-lead)*(hitStop?.51:1)
      const n=Math.ceil(advance*100)
      for(let j=0;j<n;j++)race.tick(advance/n)
      if(mode==='run'&&race.training&&(race.practiceChapter?race.d>=race.practiceChapter.end-8:
        race.defeated&&race.time-race.victoryAt>1.91))state('trained')
      tutor()
      if(race.time>cueUntil || mode!=='run')el('cue').hidden=true
      hud()
    }else{
      endTime+=dt
      if(mode==='crash'&&endTime>(race.deliveryCrash?1.22:race.collision?.fatal?1.06:.65))state('lost')
      if(mode==='finish'&&endTime>(pursuit?5.25:3.1))state('won')
    }
    render(dt)
  }else if(mode==='town'&&now-last>32&&!document.hidden){
    const dt=Math.min(.09,(now-last)/1000)
    last=now
    exhibit.time+=dt
    render(dt)
  }else if(mode==='won' && now-last>42 && !document.hidden){
    const dt=Math.min(.09,(now-last)/1000)
    endTime+=dt
    last=now
    render(dt)
  }
}
audioStatus()
state('menu')
const preset=new URLSearchParams(location.search).get('track')
if(preset!=null)tracks(preset)
requestAnimationFrame(frame)
// Preload without obscuring the menu, even if graphics are unavailable.
if(window.requestIdleCallback)requestIdleCallback(()=>{
  if(!view&&!document.hidden&&mode==='menu'&&!failed){
    try{
      if(el('view').getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})&&prepare()){
        view.draw(pursuit?new Chase(()=>{},0):new Race(()=>{},track(0)),0,'idle')
      }
    }catch(error){
      failed=true
      console.warn('FrostRun',error)
    }
  }
},{timeout:1900})
