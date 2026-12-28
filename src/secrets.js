import {CHAPTERS,ROADS} from './chapters.js'
import {LANE} from './race.js'

export const TOYS=['Подарок','Карамель','Бубенец','Конёк','Пряник','Матрёшка','Ёлочка','Самовар','Капля','Вентиль','Фонарик','Золотая утка']
export const LOOKS=[['Зимний',0],['Дракончик',2],['Космонавт',4],['Пряничный',7],['Пингвин',10],['Золотой',12]]
export const LEVELS=[[0,'Снежная площадь'],[1,'Огни на ёлке'],[2,'Каток'],[3,'Карусель'],[5,'Экспресс'],[10,'Салют']]
export const EVENTS={rain:'Подарочный дождь',aurora:'Северное сияние',train:'Полярный экспресс',tree:'Побег ёлки',cart:'Гонка на тележке',duck:'Утиная волна',mirror:'Ледяной двойник'}
export const countToys=mask=>TOYS.filter((_,i)=>mask&(1<<i)).length
export const levelOf=plays=>LEVELS.filter(([n])=>plays>=n).length-1
export const owns=(profile,id)=>!!LOOKS[id]&&countToys(profile.mask)>=LOOKS[id][1]
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0
function profile(text){
  let raw
  try{raw=JSON.parse(text)}catch{}
  const p={mask:count(raw?.mask)&4095,look:count(raw?.look),visits:ROADS.map((_,i)=>count(raw?.visits?.[i]))}
  for(const key of ['plays','wins','losses','smashes','shows','starts','replays'])p[key]=count(raw?.[key])
  if(!owns(p,p.look))p.look=0
  return p
}

// Keep the approach clear of the push aftershock and the two camera rolls.
// Choose a lane reachable in one move from BOTH adjacent marked rows.
export function secretGate(r,i,mask){
  const road=r.routes[i],base=4*ROADS.indexOf(road)
  const {start,end}=CHAPTERS[i]
  const rows=r.path.filter(p=>p.at>start&&p.at<=end)
  const options=[]
  for(let j=3;j<=10;j++){
    const a=rows[j],b=rows[j+1]
    if(i===1&&(j<4||j>7))continue
    if(r.pulses.some(p=>p.at===a.at)||r.clocks.some(c=>c.at===a.at+5))continue
    const lane=a.lane===b.lane?(a.lane?0:((r.seed+j)%2?1:-1)):b.lane
    const warning=r.pulses.some(p=>p.at===b.at)
    const rank=(a.lane===b.lane?3:0)+(!a.jump&&!b.jump?4:0)+(j>=6?1:0)-(warning?10:0)
    options.push({at:a.at+8,lane,rank})
  }
  const best=Math.max(...options.map(o=>o.rank))
  const candidates=options.filter(o=>o.rank===best)
  const {at,lane}=candidates[(r.seed+i)%candidates.length]
  const missing=[0,1,2,3].map(n=>base+n).find(n=>!(mask&1<<n))
  const golden=road==='sewer'&&missing==null
  const id=missing??(golden?11:base+(r.seed+i)%4)
  return {at,lane,road,id,golden,entered:null,taken:false}
}

// One surprise per full run. Rotate the city scenes and derive every
// other encounter from the chosen first road. An unseen event is retained.
function schedule(index,road){
  const slot=index%8
  if(slot%2){
    if(!road)return null
    return {id:{mall:'cart',sewer:'duck',fair:'mirror'}[road],start:319,end:412}
  }
  return {id:['rain','aurora','train','tree'][slot/2],start:slot?132:151,end:slot?225:235}
}

export function tickSecrets(r,prev){
  const s=r.secrets
  if(!s||r.training)return
  const crosses=at=>prev<at&&r.d>=at
  if(s.tease&&!r.calm&&crosses(12))r.emit('bonk')
  if(s.event&&crosses(s.event.start))r.emit('spectacle',s.event)
  if(crosses(208)&&r.feats.clean)r.emit('fluster')
  for(const g of s.gates){
    if(g.entered===null&&crosses(g.at)){
      g.entered=Math.abs(r.x-g.lane*LANE)<=1.16
      if(!g.entered)s.missed??=g
    }
    if(!g.entered||g.taken||!crosses(g.at+5))continue
    g.taken=true
    if(g.golden){
      // A collectable causeway between two streets. Keep the existing
      // obstacles and jumps so taking it never invalidates a shared code.
      s.gold={start:g.at+5,end:g.at+77}
      r.magnet=Math.max(r.magnet,72/r.speed)
    }
    r.emit('treasure',g)
  }
}

// A run spans any number of checkpoint retries. Only the transient road
// state rolls back. The toy shelf and city milestones are permanent.
export function season(load,save){
  const key='town'
  const p=profile(load(key))
  let run
  function sync(){
    const saved=profile(load(key))
    p.mask|=saved.mask
    for(const k of ['plays','wins','shows','starts','replays'])p[k]=Math.max(p[k],saved[k])
    p.visits=p.visits.map((v,i)=>Math.max(v,saved.visits[i]))
    return p
  }
  function commit(){save(key,JSON.stringify(p))}
  function wear(id){
    if(!Number.isInteger(id)||!owns(sync(),id))return false
    p.look=id
    commit()
    return true
  }
  function begin(r,replay=false){
    sync()
    r.look=p.look
    r.toyMask=p.mask
    r.townLevel=levelOf(p.plays)
    if(r.training)return
    if(!r.checkpoint||!run){
      run={credited:false,won:false,shown:false,visited:new Set(),index:p.shows,
        helmet:p.smashes>=2,tease:p.losses>=2,frequent:p.visits.map(v=>v>=2),
        toys:new Set(),smashes:new Set()}
      p.starts++
      if(replay)p.replays++
      commit()
    }
    const cp=r.checkpoint?.secrets
    r.secrets={gates:cp?.gates.map(g=>({...g}))||[],event:schedule(run.index,r.routes[0]),
      missed:cp?.missed,helmet:run.helmet,tease:run.tease,duck:cp?.duck,
      newToys:[...run.toys],levelUp:run.levelUp}
  }
  function event(r,action,target){
    const s=r.secrets
    if(!s)return
    if(action==='fork'){
      const i=r.routes.length-1,road=ROADS.indexOf(target.road)
      const g=secretGate(r,i,p.mask)
      s.gates.push(g)
      if(!i)s.event=schedule(run.index,target.road)
      s.duck=target.road==='sewer'&&run.frequent[road]
      if(!run.visited.has(i)){
        run.visited.add(i)
        p.visits[road]++
        commit()
      }
    }else if(action==='checkpoint'){
      target.secrets={gates:s.gates.map(g=>({...g})),missed:s.missed&&{...s.missed},duck:s.duck}
    }else if(action==='spectacle'&&!run.shown){
      p.shows++
      run.shown=true
      commit()
    }else if(action==='treasure'){
      target.repeat=!!(sync().mask&1<<target.id)
      if(!target.repeat){
        p.mask|=1<<target.id
        r.toyMask=p.mask
        run.toys.add(target.id)
        s.newToys=[...run.toys]
        commit()
      }
    }else if(action==='smash'){
      run.smashes.add(target.at)
    }else if(action==='win'||action==='lose'){
      sync()
      if(!run.credited){
        const previous=levelOf(p.plays++)
        r.townLevel=levelOf(p.plays)
        if(r.townLevel>previous)run.levelUp=s.levelUp=r.townLevel
        if(action==='lose')p.losses++
        run.credited=true
      }
      if(action==='win'&&!run.won){run.won=true;p.wins++;p.losses=0}
      p.smashes=run.smashes.size
      commit()
    }
  }
  return {sync,wear,begin,event}
}
