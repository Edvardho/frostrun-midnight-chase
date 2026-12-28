import {TOYS,LOOKS,LEVELS,countToys,levelOf,owns} from './secrets.js'
import {ROADS,ROAD_NAMES} from './chapters.js'
const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const routes=['в торговом центре','на ярмарке','в канализации']
const entries=['За витриной','В полосатом шатре','За водопадом']
const tabs=['Площадь','Игрушки','Образы']
const names=['Ёлка','Каток','Карусель','Поезд','Салют']
const plural=n=>n===1?'забег':n<5?'забега':'забегов'

export function townUI({season,open,back,play}){
  $('options').insertAdjacentHTML('afterbegin','<button id="myTown"></button>')
  $('game').insertAdjacentHTML('beforeend',`<section id="town" hidden aria-label="Тайны города">
    <div id="exhibit"><button class="square" id="townBack" aria-label="Назад">${icon('close')}</button>
      <h2 id="townTitle"></h2><div id="caption"></div></div>
    <div id="townPanel"><div id="townTabs">${tabs.map(title=>'<button>'+title+'</button>').join('')}</div>
      <div id="townBody"></div>
      <div id="townFoot"><p id="townHint"></p><button id="townAction" class="primary"></button></div>
    </div></section>`)
  $('guide').insertAdjacentHTML('beforeend','<div>'+icon('gift')+'<span>В каждой локации есть тайник с золотой замочной скважиной. Пробеги через него за игрушкой. Четвёртая находка в канализации открывает Золотой путь.</span></div>')
  $('haul').insertAdjacentHTML('afterend','<button id="cityClaim" hidden></button>')
  $('townBack').onclick=back
  $('myTown').onclick=()=>open(0)
  $('cityClaim').onclick=()=>open(0)
  let tab=0,chosen=0,look=0,summary='',preview,unlocked=-1,playLabel
  const body=$('townBody'),hint=$('townHint'),action=$('townAction')
  function menu(){
    const profile=season.sync()
    $('myTown').innerHTML=icon('gift')+'Мой город <b>'+countToys(profile.mask)+'/12</b>'
  }
  function screen(mode,r){
    $('town').hidden=mode!=='town'
    const claim=$('cityClaim')
    claim.hidden=true
    if(mode==='menu'){menu();summary='';unlocked=-1}
    if(!['won','lost'].includes(mode)||!r?.secrets)return
    const s=r.secrets,p=season.sync(),n=s.newToys.length
    const after=countToys(p.mask)
    unlocked=LOOKS.reduce((last,[,need],i)=>need>after-n&&need<=after?i:last,-1)
    const missed=s.gates.find(g=>g.entered===false&&!(p.mask&1<<g.id))
    const next=TOYS.findIndex((_,i)=>!(p.mask&1<<i))
    summary=missed?entries[Math.floor(missed.id/4)]+' на '+missed.at+' м осталась игрушка «'+TOYS[missed.id]+'».':
      next>=0?'Следующая игрушка «'+TOYS[next]+'» ждёт '+routes[Math.floor(next/4)]+'.':'Все игрушки на ёлке! Вернись к водопаду за Золотым путём.'
    claim.hidden=false
    const title=s.levelUp?'Открыто · '+LEVELS[s.levelUp][1]:n?'Игрушки +'+n:'Мой город'
    const prompt=unlocked>0&&p.look!==unlocked?'Новый образ · '+LOOKS[unlocked][0]:missed?entries[Math.floor(missed.id/4)]+' · '+missed.at+' м':n?'На ёлке '+countToys(p.mask)+'/12':next>=0?TOYS[next]+' · '+ROAD_NAMES[ROADS[Math.floor(next/4)]]:'Коллекция 12/12'
    claim.innerHTML=icon('gift')+'<span>'+title+'<small>'+prompt+'</small></span>'+icon('arrow')
  }
  function render(){
    const p=season.sync(),n=countToys(p.mask),level=levelOf(p.plays)
    preview.townLevel=level
    preview.look=tab===2?look:p.look
    preview.showroom={tab,chosen,mask:p.mask}
    for(const [i,b] of [...$('townTabs').children].entries())b.setAttribute('aria-pressed',String(tab===i))
    $('townTitle').textContent=tab===0?'Тайны города':tab===1?'Ёлочные игрушки':'Гардероб'
    action.onclick=play
    action.textContent=playLabel
    action.disabled=false
    if(tab===0){
      const need=LEVELS[level+1]?.[0]-p.plays
      $('caption').textContent=level===5?'Город встречает Новый год!':'Дальше · '+LEVELS[level+1][1]+' через '+need+' '+plural(need)
      body.innerHTML='<div class="townStat">'+icon('trophy')+'Забеги '+p.plays+'<span>Победы '+p.wins+'</span></div><div class="milestones">'+
        names.map((title,i)=>'<div class="'+(level>i?'lit':'')+'"><i>'+(level>i?'✓':LEVELS[i+1][0])+'</i>'+title+'</div>').join('')+'</div>'+
        '<button class="openShelf">'+icon('gift')+'Игрушки '+n+'/12 '+icon('arrow')+'</button>'
      const link=body.querySelector('button')
      const offer=unlocked>0&&p.look!==unlocked
      if(offer)link.innerHTML=icon('gift')+'Примерить · '+LOOKS[unlocked][0]+' '+icon('arrow')
      link.onclick=()=>show(offer?2:1,offer?unlocked:null)
      hint.textContent=summary||'Каждый забег добавляет огни городу. Поражения тоже в счёт!'
    }else if(tab===1){
      const group=Math.floor(chosen/4),got=!!(p.mask&1<<chosen)
      $('caption').textContent=(got?'✓  ':'')+TOYS[chosen]+'  ·  '+(got?'На ёлке':'Найди в тайнике')
      body.innerHTML='<div class="shelf">'+ROADS.map((road,i)=>'<div><strong>'+['ТЦ','Ярмарка','Тоннель'][i]+'</strong>'+
        TOYS.slice(i*4,i*4+4).map((title,j)=>{
          const k=i*4+j
          return '<button aria-label="'+title+'" data-toy="'+k+'" aria-pressed="'+(k===chosen)+'">'+(p.mask&1<<k?icon('star'):'?')+'</button>'
        }).join('')+'</div>').join('')+'</div>'
      for(const b of body.querySelectorAll('button'))b.onclick=()=>{chosen=+b.dataset.toy;render()}
      hint.textContent=n+'/12 · '+(chosen===11&&got?'Войди в золотой водопад. Впереди Золотой путь и магнит!':entries[group]+' '+routes[group]+'. Ищи золотой замок.')
    }else{
      const available=owns(p,look),active=look===p.look,need=LOOKS[look][1]-n
      $('caption').textContent=LOOKS[look][0]+(active?' · На герое':'')
      body.innerHTML='<div class="outfits">'+LOOKS.map(([name,need],i)=>'<button data-look="'+i+'" aria-pressed="'+(look===i)+'"><i></i>'+name+'<small>'+(i===p.look?'✓':n>=need?'':need+icon('gift'))+'</small></button>').join('')+'</div>'
      for(const b of body.querySelectorAll('button'))b.onclick=()=>{look=+b.dataset.look;render()}
      hint.textContent=available?'У каждого образа свой рюкзак и след на снегу.':'Собери ещё '+need+(need===1?' игрушку':need<5?' игрушки':' игрушек')+'. На ёлке '+n+' из 12.'
      if(!active&&available){
        action.textContent='Надеть'
        action.onclick=()=>{season.wear(look);render()}
      }
    }
  }
  function show(i,suggested){
    const p=season.sync()
    tab=i
    if(i===2)look=suggested??p.look
    if(i===1)chosen=Math.max(0,TOYS.findIndex((_,j)=>p.mask&1<<j))
    render()
  }
  for(const [i,b] of [...$('townTabs').children].entries())b.onclick=()=>show(i)
  $('townTabs').children[1].title='Коллекция'
  return {screen,visit(r,i,label){preview=r;playLabel=label;show(i)}}
}
