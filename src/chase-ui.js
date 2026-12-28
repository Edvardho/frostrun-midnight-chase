import {FINISH_STARS,FEAT_POINTS} from './feats.js'
import {awardUI} from './rewards.js'
import {CHASE_GOAL} from './chase.js'
import {CHAPTERS,ROADS,ROAD_NAMES,screenSide,FIRST_DUEL,FINAL_DUEL} from './chapters.js'
const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const metres=CHASE_GOAL.toLocaleString('ru-RU')
export function dayTrack(date=new Date()){
  // The civil date, rather than a 24h timer from launch, determines the course.
  const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
  return {day,seed:(day*7919+131207)%1000000}
}
const shortName={mall:'ТЦ',fair:'Ярмарка',sewer:'Тоннель'}
const medals=r=>(r.d>=r.goal?1:0)|(r.clockCount===9?2:0)|(r.clears===8?4:0)
function badges(mask){
  return ['gift','watch','ripple'].map((id,i)=>'<i class="'+(mask&(1<<i)?'lit':'')+'">'+icon(id)+'</i>').join('')
}
function summary(r){
  return '<span>'+icon('watch')+r.clockCount+'/9</span><span>'+icon('ripple')+r.clears+'/8</span>'+
         '<span>'+icon('shield')+'×'+r.shields+'</span>'
}

export function chaseUI({openTracks,practice,choose,dayRun,load,save,calm,setCalm}){
  document.title='Frost City · Бегом за подарком'
  $('game').classList.add('midnight')
  $('game').insertAdjacentHTML('beforeend',`<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs>
    <symbol id="bolt" viewBox="0 0 40 44"><path d="M22 2 4 25h13l-2 17 21-26H22l6-14Z" fill="#ffda38" stroke="#fff5c3" stroke-width="2.4" stroke-linejoin="round"/></symbol>
    <symbol id="reserve" viewBox="0 0 40 40"><circle r="18" cx="20" cy="20" fill="#f69710" stroke="#fffa9e" stroke-width="3"/><use href="#flake" x="6" y="6" width="28" height="28" color="#fff"/></symbol>
    <symbol id="flake" viewBox="0 0 32 32"><g stroke="currentColor" stroke-width="2.9" fill="none" stroke-linecap="round"><path id="ray" d="M16 2v28m-4-25 4 4 4-4m-8 22 4-4 4 4"/><use href="#ray" transform="rotate(60 16 16)"/><use href="#ray" transform="rotate(120 16 16)"/></g></symbol>
    <symbol id="watch" viewBox="0 0 36 40"><path fill="none" stroke="#ffe46b" stroke-width="3" d="M15 10V4Q18 0 21 4V10"/><circle cx="18" cy="22" r="16" stroke="#ffac00" stroke-width="2.6" fill="#ffff89"/><circle cx="18" cy="22" r="12" stroke="#824826" stroke-width="1.5" fill="#bffbff"/><path stroke="#1b2872" stroke-width="3" fill="none" stroke-linecap="round" d="M18 14V22L24 25"/><circle cx="18" cy="22" r="2" fill="#ee0d44"/></symbol>
    <symbol id="ripple" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" stroke="#ffafee" stroke-width="2" fill="#db227f"/><path d="M9 29L20 21L31 29M9 19L20 11L31 19" fill="none" stroke="#fff9cd" stroke-linecap="round" stroke-width="4"/></symbol>
    <symbol id="shield" viewBox="0 0 40 44"><path d="M20 3L36 9Q38 32 20 41Q2 32 4 9Z" fill="#2cdfff" stroke="#dcffff" stroke-width="3"/><path fill="#0576eb" d="M20 8L32 12Q32 29 20 36Z"/><path fill="#fff" d="M18 12H22V19H28V23H22V29H18V23H12V19H18Z"/></symbol>
  </defs></svg>`)
  $('start').insertAdjacentHTML('beforebegin','<div class="story">'+icon('watch')+'Полночь в Фрост-Сити</div>')
  const route=$('tracks')
  route.replaceWith(Object.assign(document.createElement('div'),{id:'modes'}))
  $('modes').innerHTML='<button id="daily" class="square">'+icon('trophy')+'Трасса дня</button><button id="training" class="square">'+icon('flake')+'Тренировка</button>'
  $('training').onclick=choose
  $('daily').onclick=()=>dayRun(dayTrack())
  $('modes').insertAdjacentHTML('afterend','<div id="options"><button id="calm">Без вращения</button></div>')
  const toggle=$('calm')
  toggle.setAttribute('aria-pressed',String(calm))
  toggle.onclick=()=>{
    const on=toggle.getAttribute('aria-pressed')!=='true'
    toggle.setAttribute('aria-pressed',String(on))
    setCalm(on)
  }
  route.className='secondary'
  route.onclick=openTracks
  document.querySelector('#guide .note').remove()
  const guide=$('guide')
  guide.querySelector('p').textContent='Хватун остановил часы Фрост-Сити в 23:59. Верни подарки за '+metres+' м и встреть Новый год!'
  const rules=guide.querySelectorAll('div span')
  rules[0].textContent='Обходи курьеров, фургоны и коробки.'
  rules[1].textContent='Прыгай через лёд, сугроб, барьер и робота.'
  rules[2].textContent='Вниз — быстро на землю.'
  rules[3].textContent='Бита спасёт один раз. Удар по F или кнопке притянет звёзды.'
  rules[5].textContent='20 звёзд без урона вернут жизнь.'
  const more=[['route','Перед развилкой займи нужную полосу. Слева — торговый центр, прямо — ярмарка, справа — спуск в тоннель. На каждой развилке путь можно поменять.'],['watch','Каждые 3 циферблата дают щит на один удар.'],['ripple','Прыгай через розовые волны. За каждые 4 получишь запасной снежок. При перевороте двигайся по экрану.'],['flake','Лови снежки в кольцах. Герой бросит их сам и использует запас, когда колец не хватит.'],['trophy','На трассе дня три цели. Дойди до финиша, собери 9 часов и перепрыгни все 8 волн. Можно за несколько попыток.']]
  guide.insertAdjacentHTML('beforeend',more.map(([id,text])=>'<div>'+icon(id)+'<span>'+text+'</span></div>').join(''))
  guide.insertAdjacentElement('afterend',route)
  guide.insertAdjacentHTML('afterend','<div id="drills" hidden></div>')
  const drills=$('drills')
  drills.innerHTML=CHAPTERS.map(c=>'<button data-stage="'+c.id+'">'+icon(['','ripple','watch','star'][c.id])+c.name+'</button>').join('')+
    '<button data-stage="0" id="practice">'+icon('flake')+'Бой с Хватуном</button><small>Без записи рекорда</small>'
  let practiceRoad='fair'
  const roadLabels=ROADS.map((key,i)=>'<button data-road="'+key+'" aria-pressed="'+(i===1)+'">'+(i===0?'ТЦ':ROAD_NAMES[key])+'</button>')
  drills.insertAdjacentHTML('afterbegin','<div id="roadPick" role="group" aria-label="Где тренироваться">'+roadLabels.join('')+'</div>')
  for(const btn of drills.querySelectorAll('[data-road]'))btn.onclick=()=>{
    practiceRoad=btn.dataset.road
    for(const b of btn.parentElement.children)b.setAttribute('aria-pressed',String(btn===b))
  }
  for(const btn of drills.querySelectorAll('[data-stage]'))btn.onclick=()=>practice(+btn.dataset.stage,undefined,practiceRoad)
  $('metres').nextSibling.textContent=' / '+metres+' м'
  document.querySelector('.distance').insertAdjacentHTML('beforeend','<strong id="saved" hidden></strong>')
  $('hud').insertAdjacentHTML('beforeend','<div id="countdown" hidden></div>')
  const rail=document.querySelector('.rail')
  for(const c of CHAPTERS)rail.insertAdjacentHTML('beforeend','<b class="zone" style="left:'+100*c.start/CHASE_GOAL+'%;width:'+30000/CHASE_GOAL+'%"></b>')
  for(const d of [FIRST_DUEL,FINAL_DUEL])rail.insertAdjacentHTML('beforeend','<b class="flag" style="left:'+100*d/CHASE_GOAL+'%"></b>')
  $('hud').insertAdjacentHTML('beforeend','<div id="boss" hidden><span id="bossName"></span><span id="hits"></span></div><div id="watches" hidden></div><div id="guard" hidden></div>')
  $('result').insertAdjacentHTML('afterend','<div id="haul" hidden></div>')
  $('details').insertAdjacentHTML('afterend','<div id="motionSlot" hidden></div>')
  const awards=awardUI(load,save)
  $('boss').insertAdjacentHTML('beforeend','<small id="ammo"></small>')
  $('hud').insertAdjacentHTML('beforeend','<div id="toast" hidden></div><div id="finalStars" hidden></div>')
  document.querySelector('.score').insertAdjacentHTML('afterbegin','<span id="pointsLive"></span>')
  const heads=$('boss'), name=$('bossName'), hits=$('hits')
  let lastKey='',lastHUD='',lastDay,subject,previousPoints,toastUntil=0
  function notify(r,text,kind='gold',duration=1.14){
    const toast=$('toast')
    if(toastUntil>r.time&&subject===r&&toast.dataset.tone==='reserve'&&kind!=='reserve')return
    toastUntil=r.time+duration
    toast.textContent=text
    toast.dataset.tone=kind
    toast.hidden=false
    if(!r.calm)toast.animate?.([{transform:'translateY(8px)',opacity:.25},{transform:'none',opacity:1}],{duration:160})
  }
  function dailyInfo(){
    const today=dayTrack()
    try{
      const data=JSON.parse(load('day'))
      if(data?.day===today.day&&Number.isInteger(data.mask)&&Number.isInteger(data.score))return data
    }catch{}
    return lastDay?.day===today.day?lastDay:{day:today.day,mask:0,score:0}
  }
  function refreshDay(){
    const d=dailyInfo()
    $('daily').innerHTML='<span>'+icon('trophy')+'Трасса дня</span>'+(d.score||d.mask?'<small>'+badges(d.mask)+icon('star')+d.score+'</small>':'')
  }
  window.addEventListener('focus',refreshDay)
  function remember(r){
    const today=dailyInfo()
    if(today.day!==r.daily.day)return null
    today.mask|=medals(r)
    today.score=Math.max(today.score,r.score)
    lastDay=today
    save('day',JSON.stringify(today))
    return today
  }
  function screen(mode,r){
    const paused=mode==='paused',drill=mode==='drills',training=r?.training
    const haul=$('haul')
    $('motionSlot').hidden=!paused
    const slot=$(paused?'motionSlot':'options')
    if(toggle.parentElement!==slot)slot.append(toggle)
    route.hidden=mode!=='guide'
    if(drill){
      $('heading').textContent='Тренировка'
      $('closeHelp').hidden=false
    }
    drills.hidden=!drill
    $('action').hidden=drill
    if(mode==='menu')refreshDay()
    if(mode==='finish')awards.finish(r)
    awards.screen(mode,r)
    haul.hidden=training||!['won','lost','paused'].includes(mode)
    if(mode==='won')$('heading').textContent='С Новым годом!'
    if(training&&r.practiceChapter&&['lost','trained','paused'].includes(mode)){
      const n=r.clockCount
      if(!paused){
        $('heading').textContent=mode==='lost'?'Ещё попытка!':n===3?'Все часы твои!':'Участок пройден!'
        $('result').textContent=r.practiceChapter.name+' · Часы '+n+' из 3'
        if(mode==='lost')$('action').querySelector('span').textContent='Повторить'
        else $('alternate').textContent='Ещё раз'
      }else $('alternate').textContent='С начала'
    }
    if(!haul.hidden){
      let extra=''
      if(r.daily){
        const today=remember(r)
        if(today){
          extra='<div class="today">Трасса дня '+badges(today.mask)+icon('star')+today.score+'</div>'
        }
      }
      const score=mode==='won'?'':'<span>'+icon('trophy')+r.feats.points+'</span>'
      const history=r.routes.map(road=>shortName[road]).join(' → ')
      haul.innerHTML='<div>'+score+summary(r)+'</div>'+(history?'<small class="itinerary">'+history+'</small>':'')+extra
    }
    if(paused&&!training&&r.checkpoint)$('heading').textContent='Пауза · '+Math.floor(r.d)+' м'
  }
  function update(r){
    if(subject!==r){
      subject=r
      toastUntil=0
      lastHUD=lastKey=''
      previousPoints=-1
      $('toast').hidden=true
    }
    const cache=r.secrets?.gates.find(g=>g.entered===null&&g.at-r.d<r.speed*2.35)
    if(cache){
      const label=cache.golden?'Золотой путь':'Тайник'
      if(cache.at-r.d<=7.5&&!cache.directed){
        cache.directed=true
        notify(r,label+[' · слева',' · в центре',' · справа'][screenSide(r)*cache.lane+1],'reserve',.85)
      }else if(!cache.announced&&!cache.directed){
        cache.announced=true
        notify(r,label+' за препятствием','reserve',1.75)
      }
    }
    const f=r.feats
    if(previousPoints!==f.points){
      previousPoints=f.points
      $('pointsLive').hidden=!!r.training
      $('pointsLive').innerHTML=icon('trophy')+f.points
    }
    if(r.time>=toastUntil&&!$('toast').hidden)$('toast').hidden=true
    const final=$('finalStars')
    final.hidden=!!r.training||(r.defeated!==2&&r.d<r.stars[r.stars.length-FINISH_STARS].at-7)
    if(!final.hidden){
      const label=f.perfectFinish||f.lastStars===FINISH_STARS?'Идеальный финиш +'+FEAT_POINTS.finish:'Финиш · '+f.lastStars+'/'+FINISH_STARS
      if(final.textContent!==label)final.textContent=label
    }
    const saved=$('saved')
    saved.hidden=r.training||r.time-r.gateAt>1.3||!!r.countdown
    if(!saved.hidden)saved.textContent='✓  '+r.checkpoint.d+' м'
    const counter=$('countdown')
    counter.hidden=!r.countdown
    if(!counter.hidden&&counter.textContent!==String(r.countdown)){
      counter.textContent=r.countdown
      counter.animate?.([{transform:'scale(1.34)'},{transform:'scale(1)'}],{duration:r.calm?0:245})
    }
    const b=r.battle
    const fighting=!!b&&b.round>r.defeated
    heads.hidden=!fighting
    $('hud').classList.toggle('duel',fighting)
    $('hud').classList.toggle('practice',!!r.training)
    const key=[r.chapter?.id,r.routes.at(-1),r.clockCount,r.shields,!!r.training,r.clears,r.reserve,fighting].join('-')
    if(lastHUD!==key){
      lastHUD=key
      const w=$('watches'),guard=$('guard')
      w.hidden=!r.chapter
      const earning=r.chapter&&r.chapter.id!==2
      const reserve=!fighting&&r.reserve&&r.defeated<2
      guard.hidden=!r.shields&&!reserve
      guard.innerHTML=(r.shields?icon('shield')+'×'+r.shields:'')+(reserve?icon('reserve')+'×'+r.reserve:'')
      if(r.chapter){
        const dots='<i class="dots">'+[0,1,2].map(n=>'<b class="'+(r.clockCount%3>n?'on':'')+'"></b>').join('')+'</i>'
        w.innerHTML='<span>'+shortName[r.routes[r.chapter.id-1]]+' · '+r.chapter.name+'</span>'+icon('watch')+r.clockCount+'/'+(r.practiceChapter?3:9)+
          dots+icon('shield')+(earning?'<em>'+icon('ripple')+r.clears+'/'+(r.practiceChapter?4:8)+'</em>':'')
      }
    }
    if(!fighting){lastKey='';return}
    const fight=[b.round,r.hits,!!r.training,r.ringsLeft,r.reserve,!!r.shot].join('-')
    if(fight===lastKey)return
    lastKey=fight
    name.textContent=r.training?'Тренировка':'Хватун · Бой '+b.round+'/2'
    const critical=r.stillNeeded>0&&r.stillNeeded===r.ringsLeft&&!r.reserve
    heads.classList.toggle('critical',critical)
    const left=r.stillNeeded
    $('ammo').innerHTML=(left?(critical?'Последний шанс · ':'')+'Нужно '+left+' · Колец '+r.ringsLeft:'В полёте!')+
      (r.reserve?' '+icon('reserve')+'×'+r.reserve:'')
    hits.setAttribute('aria-label','Попадания '+r.hits+' из '+b.need)
    if(hits.children.length!==b.need)hits.innerHTML=('<i>'+icon('flake')+'</i>').repeat(b.need)
    for(let i=0;i<b.need;i++)hits.children[i].classList.toggle('landed',i<r.hits)
  }
  return {screen,update,remember,notify}
}
