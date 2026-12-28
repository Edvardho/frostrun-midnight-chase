import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {EVENTS} from '../src/secrets.js'
import {FORKS,ROADS} from '../src/chapters.js'

const cases=[
  ['rain',181],['cart',360,'mall'],['aurora',177],['mirror',349,'fair'],
  ['train',172],['duck',368,'sewer'],['tree',163],['duck',360,'sewer']
]
const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1152,height:648},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.stack||e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  const ready=async()=>{
    await p.evaluate(()=>document.fonts.ready)
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
    assert.equal(await p.locator('#hatchFX').count(),0)
  }
  const shot=async label=>{
    if(process.env.CHASE_SHOTS)await p.screenshot({
      path:join(process.env.CHASE_SHOTS,'event-'+label+'.png'),animations:'disabled'
    })
    assert.deepEqual(errors,[])
  }
  const tap=async selector=>{
    assert(await p.locator(selector).isVisible(),selector)
    await p.locator(selector).tap({timeout:5000})
  }
  const cdp=await p.context().newCDPSession(p)
  async function steerTo(lane){
    const start=await p.evaluate(()=>probe.race.lane)
    const step=Math.sign(lane-start)
    for(let i=start;i!==lane;i+=step){
      for(const [type,x] of [['touchStart',576],['touchMove',576+step*96],['touchEnd',null]]){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y:430}]})
      }
      assert.equal(await p.evaluate(()=>probe.race.lane),i+step)
    }
  }
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>1
    let previous,index,jumped
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.advanceTo=end=>{
      const r=probe.race
      if(previous!==r){previous=r;index=0;jumped=false}
      // Keep genuine input, collisions and modal transitions. Only skip
      // drawing intermediate frames between the relevant pieces of street.
      for(let f=0;r.d<end&&probe.mode==='run'&&f<5000;f++){
        const row=r.path[index]
        if(row){
          const gap=row.at-r.d
          const gate=r.secrets.gates[0]
          const hunting=gate&&gate.at>r.d&&gate.at-r.d<=5
          const lane=hunting?gate.lane:row.lane
          if(!row.fork&&(hunting||gap<=10)&&lane!==r.lane)press(lane>r.lane?'ArrowRight':'ArrowLeft')
          if(row.jump&&!jumped&&gap/r.speed<=.44){press('ArrowUp');jumped=true}
          if(gap<=0){index++;jumped=false}
        }
        if(end-r.d<.65)probe.frame(probe.last+30)
        else r.tick(.01)
      }
      const gl=document.querySelector('#view').getContext('webgl2')
      return {
        mode:probe.mode,d:r.d,lives:r.lives,score:r.score,routes:r.routes,secrets:r.secrets,
        shows:JSON.parse(localStorage.getItem('frostrun.chase.town')).shows,
        travel:r.travelFactor(),magnet:r.magnet,calls:probe.info.render.calls,
        gpu:gl.isContextLost()||gl.getError()!==gl.NO_ERROR
      }
    }
  })
  await p.goto(previewURL('chase')+'?track=000042')
  await ready()
  async function go(target){
    const state=await p.evaluate(target=>advanceTo(target),target)
    assert.deepEqual(errors,[])
    assert.equal(state.mode,'run')
    assert(state.d>=target&&state.d<target+.6,'Expected '+target+' m, got '+state.d)
    assert.equal(state.lives,3)
    assert(state.calls>0&&!state.gpu)
    assert(await p.locator('#hud').isVisible())
    assert(await p.locator('#hold').isEnabled())
    assert.equal(Number(await p.locator('#score').textContent()),state.score)
    assert.equal(Number(await p.locator('#metres').textContent()),Math.floor(state.d))
    return state
  }
  const junction=FORKS[0].at
  for(const [shows,[id,at,road]] of cases.entries()){
    if(shows){
      await tap('#hold')
      assert.equal(await p.evaluate(()=>probe.mode),'paused')
    }
    await p.evaluate(shows=>{
      const profile=shows===7?{shows,mask:4095,visits:[3,3,3],smashes:3}:{shows}
      localStorage.setItem('frostrun.chase.town',JSON.stringify(profile))
    },shows)
    // Smashes describe the previous finished run and are read on page load.
    // Reopen the link once with the complete veteran profile.
    if(shows===7){
      await p.reload()
      await ready()
    }
    await tap(shows&&shows!==7?'#alternate':'#action')
    assert.deepEqual(await p.evaluate(()=>[probe.mode,probe.race.seed,probe.race.d]),['run',42,0])
    if(road){
      assert.deepEqual((await go(junction-10)).routes,[])
      assert(await p.locator('#fork').isHidden())
      assert(await p.locator('.distance').isVisible())
      const lane=ROADS.indexOf(road)-1
      await steerTo(lane)
      assert.deepEqual((await go(junction-2)).routes,[])
      assert.equal(await p.evaluate(()=>probe.race.lane),lane)
      const entry=await go(junction+1.12)
      assert.deepEqual(entry.routes,[road])
      assert.equal(await p.locator('#hatchFX').count(),0)
      assert(await p.locator('#fork').isHidden())
      assert.deepEqual((await go(junction+7)).routes,[road])
      assert.equal(await p.locator('#hatchFX').count(),0)
      if(shows===5)await shot('slope')
    }
    const event=await p.evaluate(()=>probe.race.secrets.event)
    assert.equal(event.id,id)
    assert.equal((await go(event.start-2)).shows,shows)
    assert.equal((await go(event.start+3)).shows,shows+1)
    assert(await p.locator('#toast').isVisible())
    assert.equal(await p.locator('#toast').textContent(),EVENTS[id])
    const active=await go(at)
    assert(active.d>event.start&&active.d<event.end)
    assert.equal(active.shows,shows+1)
    if(id==='cart')assert(active.travel>1.08)
    if(road){
      assert(await p.locator('#watches').isVisible())
      assert.equal(await p.locator('#watches span').textContent(),{mall:'ТЦ',fair:'Ярмарка',sewer:'Тоннель'}[road]+' · Волна')
    }
    await shot(shows===7?'duck-veteran':id)
    if(id==='mirror'){
      await go(365)
      await shot('mirror-left')
    }
    if(id==='tree'){
      await go(178)
      await shot('tree-jump')
    }
    const after=await go(event.end+1)
    assert.equal(after.shows,shows+1)
    assert.equal(after.travel,1)
    if(shows===7){
      assert(after.secrets.duck&&after.secrets.helmet)
      const gate=after.secrets.gates[0]
      assert.deepEqual([gate.id,gate.golden,gate.road],[11,true,'sewer'])
      await go(gate.at-13)
      assert.match(await p.locator('#toast').textContent(),/Золотой путь/)
      await shot('gold-approach')
      await go(gate.at-5.8)
      await shot('gold-entrance')
      const entry=await go(gate.at+.7)
      assert(entry.secrets.gates[0].entered&&!entry.secrets.gates[0].taken)
      const pickup=await go(gate.at+6)
      assert(pickup.secrets.gates[0].taken)
      assert.deepEqual(pickup.secrets.gold,{start:gate.at+5,end:gate.at+77})
      assert.match(await p.locator('#toast').textContent(),/Золотой путь.*Магнит/)
      const gold=await go(gate.at+30)
      assert(gold.d>gold.secrets.gold.start&&gold.d<gold.secrets.gold.end)
      assert(gold.magnet>0&&await p.locator('#magnet').isVisible())
      await shot('gold')
      await go(gold.secrets.gold.end+2)
    }
  }
  assert.deepEqual(errors,[])
  console.log('All seven live events, swipe turns, tunnel slope, HUD and Golden Path passed on 000042.')
}finally{await browser.close()}
