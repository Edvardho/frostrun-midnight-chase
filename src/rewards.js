import {CHAPTERS} from './chapters.js'
import {FEAT_POINTS as value,FINISH_STARS} from './feats.js'
import {CHAIN} from './race.js'

const rewards=[
  ['watch','Хранитель времени','Собери 9 часов',r=>r.clockCount===9],
  ['ripple','На волне','Перепрыгни 8 волн',r=>r.clears===8],
  ['gift','Блестящий финиш','Собери последние 24 звезды',r=>r.feats.perfectFinish],
  ['heart','Без потерь','Не теряй сердца и не используй продолжение',r=>r.feats.clean],
  ['star','Звездопад','Собери все 416 звёзд',r=>r.score===r.stars.length],
  ['bolt','На волоске','Трижды уклонись в последний момент',r=>r.feats.near>=3]
]
const count=mask=>rewards.filter((_,i)=>mask&(1<<i)).length
const fmt=n=>n.toLocaleString('ru-RU')
const empty=()=>({best:0,mask:0})
const el=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'

export function nextGoal(r,profile){
  const firstGap=rewards.findIndex((_,i)=>!(profile.mask&(1<<i)))
  const clock=r.clocks.find(c=>c.taken==null)
  const wave=r.pulses.find(p=>!p.dodged)
  const at=x=>CHAPTERS[x.chapter-1].name+' · '+x.at+' м'
  const star=r.stars.find(s=>!s.picked)
  // Prefer a concrete missed item to a generic high-score target. Each
  // invitation restarts the same course, including on the daily track.
  if(firstGap===0&&clock)return {title:'Собери все 9 часов',detail:'Пропущены часы · '+at(clock),at:clock.at,reminder:'Часы впереди'}
  if(firstGap===1&&wave)return {title:'Перепрыгни все 8 волн',detail:'Пропущена волна · '+at(wave),at:wave.at,reminder:'Впереди пропущенная волна'}
  if(firstGap===2)return {title:'Идеальный финиш',detail:'Последние 24 звезды · +'+value.finish+' очков'}
  if(firstGap===3)return {title:'Финиш без потерь',detail:'Береги сердца, пройди без продолжений · +'+value.clean}
  if(firstGap===4&&star)return {title:'Собери все 416 звёзд',detail:'Первая пропущенная звезда · '+Math.round(star.at)+' м',at:star.at,reminder:'Впереди пропущенная звезда'}
  if(firstGap===5)return {title:'Уклонись в последний миг 3 раза',detail:'За этот забег · '+r.feats.near+' из 3'}
  return {title:'Побей рекорд · '+fmt(profile.best+value.star)+' очков',detail:'Уклоняйся в последний миг · +'+value.near+' за манёвр'}
}

export function records(load,save){
  function read(){
    try{
      const data=JSON.parse(load('awards'))
      if(Number.isSafeInteger(data?.best)&&data.best>=0&&Number.isInteger(data.mask)&&
         data.mask>=0&&data.mask<(1<<rewards.length))return data
    }catch{}
    return empty()
  }
  let profile=read()
  function refresh(){
    const saved=read()
    profile={best:Math.max(profile.best,saved.best),mask:profile.mask|saved.mask}
    return profile
  }
  function finish(r){
    if(r.training||r.d<r.goal||r.defeated!==2)return
    if(r.result)return r.result
    const prev=refresh()
    const earned=rewards.reduce((mask,item,i)=>item[3](r)?mask|(1<<i):mask,0)
    const best=Math.max(prev.best,r.feats.points)
    profile={mask:prev.mask|earned,best}
    save('awards',JSON.stringify(profile))
    const result={earned,newMask:earned&~prev.mask,record:best>prev.best,best,goal:nextGoal(r,profile)}
    const fork=CHAPTERS.findIndex(c=>result.goal.at>=c.start-6&&result.goal.at<=c.end+6)
    if(fork>=0)Object.assign(result.goal,{fork,road:r.routes[fork]})
    r.result=result
    return result
  }
  return {refresh,finish}
}

export function awardUI(load,save){
  const record=records(load,save)
  const pill=document.querySelector('.record')
  const book=document.createElement('dialog')
  book.id='book'
  book.setAttribute('aria-labelledby','bookTitle')
  book.innerHTML='<header><h2 id="bookTitle">Мои награды</h2><button class="square" id="bookClose" aria-label="Закрыть">'+icon('close')+'</button></header>'+
    '<div id="bookStats">'+icon('trophy')+'<span id="bookBest"></span>'+icon('star')+'</div><div id="cabinet"></div>'+
    '<p>Зарабатывай награды за один забег до финиша. В тренировке результаты не записываются.</p>'
  el('game').append(book)
  el('bookStats').append(el('best'))
  const open=document.createElement('button')
  open.className='pill record'
  open.id='awards'
  open.innerHTML=icon('trophy')+'<span id="personal"></span>'+icon('arrow')
  pill.replaceWith(open)
  function menu(){
    const p=record.refresh()
    el('personal').innerHTML='Рекорд '+fmt(p.best)+'<small>Награды '+count(p.mask)+'/'+rewards.length+'</small>'
  }
  function collection(){
    const p=record.refresh()
    el('bookBest').textContent=fmt(p.best)+' очков'
    el('cabinet').innerHTML=rewards.map(([id,title,desc],i)=>{
      const got=p.mask&(1<<i)
      return '<div class="'+(got?'earned':'locked')+'"><i>'+icon(id)+'</i><strong>'+title+'</strong><span>'+desc+'</span><b>'+(got?'✓':'')+'</b></div>'
    }).join('')
    book.showModal()
    book.scrollTop=0
  }
  open.onclick=collection
  el('bookClose').onclick=()=>book.close()
  window.addEventListener('focus',menu)
  window.addEventListener('storage',menu)
  el('heading').insertAdjacentHTML('afterend','<div id="ranking" hidden></div>')
  el('action').insertAdjacentHTML('beforebegin','<div id="mission" hidden></div>')
  function screen(mode,r){
    if(mode==='menu')menu()
    const rank=el('ranking'), mission=el('mission')
    rank.hidden=mission.hidden=true
    if(!r||r.training)return
    const f=r.feats
    if(mode==='paused'||mode==='lost'){
      if(mode==='lost'&&r.checkpoint&&!r.battle)el('action').querySelector('span').textContent='Продолжить с '+r.checkpoint.d+' м'
      if(mode==='lost'&&r.escaped)el('result').textContent='Не хватило снежков · '+r.hits+' из '+r.battle.need
      return
    }
    if(mode!=='won')return
    const result=record.finish(r)
    const {goal,best,record:won,newMask,earned}=result
    const progress=record.refresh()
    rank.hidden=mission.hidden=false
    rank.innerHTML='<div class="points">'+icon('trophy')+fmt(f.points)+' очков<small>'+(won?'Новый рекорд!':'Рекорд '+fmt(best))+'</small></div>'+
      '<button id="wonBadges" aria-label="Открыть награды">'+rewards.map(([id,title],i)=>{
        const bit=1<<i
        return '<i title="'+title+'" class="'+(earned&bit?'earned':progress.mask&bit?'past':'locked')+(newMask&bit?' fresh':'')+'">'+icon(id)+'</i>'
      }).join('')+'<span>'+(newMask?'Новые · '+count(newMask):'Награды · '+count(progress.mask)+'/6')+'</span></button>'
    el('wonBadges').onclick=collection
    mission.innerHTML='<div class="bonuses">'+
      '<span>Серии ×'+f.chains+'</span><span>Уклонения ×'+f.near+'</span>'+
      (f.clean?'<span>Без потерь +'+value.clean+'</span>':'')+(f.perfectFinish?'<span>Финиш +'+value.finish+'</span>':'')+'</div>'+
      '<div class="invite">'+icon(rewards.find((_,i)=>!(progress.mask&(1<<i)))?.[0]||'trophy')+
      '<div><strong>'+goal.title+'</strong><small>'+goal.detail+'</small></div></div>'
    el('action').querySelector('span').textContent='Ещё раз'
  }
  const extra='<div>'+icon('bolt')+'<span>Звезда +'+value.star+', серия из '+CHAIN+' подряд +'+value.chain+'. Уклонись в последний миг, чтобы получить +'+value.near+'.</span></div>'+
    '<div>'+icon('gift')+'<span>Все последние '+FINISH_STARS+' звезды дают +'+value.finish+'. Финиш без потери сердец и продолжений даёт ещё +'+value.clean+'.</span></div>'
  el('guide').insertAdjacentHTML('beforeend',extra)
  return {menu,screen,finish:record.finish}
}
