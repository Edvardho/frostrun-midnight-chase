import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
  const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,
    reducedMotion:'no-preference',viewport:{width:390,height:844},timezoneId:'Europe/Moscow'})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  // Hold the date through all attempts, and advance gameplay explicitly.
  await p.clock.setFixedTime(new Date('2027-01-03T12:00:00Z'))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase'))
  await p.evaluate(()=>document.fonts.ready)
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  const mode=async expected=>{
    assert.deepEqual(errors,[])
    assert.equal(await p.locator('#game').getAttribute('data-mode'),expected)
  }
  async function controls(selectors){
    return p.evaluate(list=>list.map(q=>{
      const b=document.querySelector(q)
      if(!b||b.disabled||b.closest('[inert]')||!(b.textContent.trim()||b.getAttribute('aria-label')))
        throw Error('Missing or inaccessible control '+q)
      const {x,y,width,height}=b.getBoundingClientRect()
      const cx=x+width/2,cy=y+height/2
      if(x<-.5||y<-.5||x+width>innerWidth+.5||y+height>innerHeight+.5||
        width<24||height<24||!b.contains(document.elementFromPoint(cx,cy)))
        throw Error(q+' at '+innerWidth+'×'+innerHeight+' '+JSON.stringify({x,y,width,height}))
      return [cx,cy]
    }),selectors)
  }
  async function tap(selector){
    const [[x,y]]=await controls([selector])
    await p.touchscreen.tap(x,y)
  }
  async function shot(label){
    if(process.env.CHASE_SHOTS)
      await p.screenshot({path:join(process.env.CHASE_SHOTS,label+'.png')})
  }
  const stage=id=>'#drills button[data-stage="'+id+'"]'
  const calm=async value=>assert.equal(await p.locator('#calm').getAttribute('aria-pressed'),String(value))
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await p.setViewportSize({width,height})
    await mode('menu')
    await controls(['#start','#training','#daily','#calm','#how','#speaker'])
    if(width===320)await shot('chapters-menu')
    await tap('#training')
    await mode('drills')
    await controls([stage(1),stage(2),stage(3),stage(0),'#closeHelp'])
    if(width===844)await shot('chapters-drills')
    await tap('#closeHelp')
  }
  await calm(false)
  await tap('#calm')
  await calm(true)
  const daily=()=>p.evaluate(()=>{
    const r=probe.race
    return [r.daily?.day,r.daily?.seed,r.seed,r.calm]
  })
  await tap('#daily')
  await mode('run')
  const [day,seed,route,quiet]=await daily()
  assert(Number.isInteger(day)&&Number.isInteger(seed)&&seed===route&&quiet)
  await p.evaluate(()=>{
    for(let i=0;i<60&&probe.race.d<12;i++)probe.frame(probe.last+80)
  })
  assert(await p.evaluate(()=>probe.race.score>0))
  await tap('#hold')
  await mode('paused')
  await calm(true)
  await tap('#calm')
  await calm(false)
  await tap('#action')
  await mode('run')
  assert.deepEqual(await daily(),[day,seed,route,false])
  await tap('#hold')
  await tap('#alternate')
  await mode('run')
  assert.deepEqual(await daily(),[day,seed,route,false])
  await tap('#hold')
  await tap('#home')
  await mode('menu')
  await calm(false)
  await tap('#daily')
  assert.deepEqual(await daily(),[day,seed,route,false])
  await tap('#hold')
  await tap('#home')
  console.log('Mobile menu, training selection, daily seed, pause, restart and rotation switch passed.')

  const progress=()=>p.evaluate(()=>[document.getElementById('best').textContent,
    ...['best','track','day'].map(k=>localStorage.getItem('frostrun.chase.'+k))])
  const saved=await progress()
  await p.evaluate(()=>{
    // Read the marked path, but steer only via player controls. Keep the
    // jump history across pauses so resuming can't inject another jump.
    const jumped=new WeakSet()
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.follow=target=>{
      const r=probe.race
      for(let i=0;i<430&&probe.mode==='run'&&r.d<target;i++){
        const next=r.path.find(row=>row.at>r.d)
        if(next){
          const gap=next.at-r.d
          if(gap<=10&&next.lane!==r.lane){
            const inverted=!r.calm&&r.d>899&&r.d<1067
            const dir=Math.sign(next.lane-r.lane)
            const before=r.lane
            press(dir*(inverted?-1:1)>0?'ArrowRight':'ArrowLeft')
            if(r.lane!==before+dir)throw Error('Incorrect screen direction at '+r.d)
          }
          if(next.jump&&gap/r.speed<.475&&!jumped.has(next)){
            press('Space')
            jumped.add(next)
          }
        }
        probe.frame(probe.last+80)
      }
      return [probe.mode,r.d,r.lives,r.clockCount,r.shields,r.clears]
    }
  })
  const follow=target=>p.evaluate(d=>follow(d),target)
  const stamp=()=>p.evaluate(()=>{
    const r=probe.race
    return [r.time,r.d,r.score,r.lives,r.clockCount,r.clockFlight?.at,r.lane,r.y]
  })
  for(const id of [1,2,3]){
    await tap('#training')
    await tap(stage(id))
    await mode('run')
    const initial=await p.evaluate(()=>{
      const r=probe.race
      return [r.practiceChapter.id,r.training,r.d,r.seed,r.practiceChapter.start,r.calm]
    })
    const [,training,d,track,start,still]=initial
    assert(initial[0]===id&&training&&!still)
    const stop=id===2?930:await p.evaluate(id=>probe.race.clocks.find(c=>c.chapter===id).at,id)
    await follow(stop)
    const before=await stamp()
    assert(before[1]>=stop&&before[1]<stop+2)
    if(id!==2)assert.equal(before[5],stop,'Pause during clock flight')
    await shot('chapter-'+id)
    await tap('#hold')
    await mode('paused')
    await p.evaluate(()=>{for(let i=0;i<25;i++)probe.frame(probe.last+80)})
    assert.deepEqual(await stamp(),before)
    await tap('#action')
    await mode('run')
    const result=await follow(start+310)
    assert.equal(result[0],'trained',JSON.stringify(result))
    assert.deepEqual(result.slice(2),[3,3,1,id===2?0:4])
    assert.match(await p.locator('#result').textContent(),/3 из 3/)
    await tap('#alternate')
    await mode('run')
    assert.deepEqual(await p.evaluate(()=>{
      const r=probe.race
      return [r.practiceChapter.id,r.d,r.seed,r.clockCount,r.shields,r.clears,r.score]
    }),[id,d,track,0,0,0,0])
    await tap('#hold')
    await tap('#home')
    await mode('menu')
    assert.deepEqual(await progress(),saved,'Practice changed best score, last track or daily progress')
  }
  await p.clock.setFixedTime(new Date('2027-01-04T12:00:00Z'))
  await tap('#daily')
  const [tomorrow,newSeed,newRoute]=await daily()
  assert.equal(tomorrow,day+1)
  assert(newSeed!==seed&&newSeed===newRoute)
  assert.deepEqual(errors,[])
  console.log('Three chapter wins, clock flights, screen-relative controls, replay, isolated progress and day rollover passed.')
}finally{await browser.close()}
