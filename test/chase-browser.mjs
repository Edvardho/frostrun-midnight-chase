import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})
const errors=[]
async function pageFor(file,mobile){
  const page=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:864,height:486}})
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await page.addInitScript(()=>{
    // Record text actually drawn into procedural textures, including debris.
    window.parcelText = new Set()
    for (const method of ['fillText','strokeText']) {
      const proto=CanvasRenderingContext2D.prototype
      const draw=proto[method]
      proto[method]=function(value,...args){
        window.parcelText.add(value)
        return draw.call(this,value,...args)
      }
    }
    let frame
    window.requestAnimationFrame=f=>{frame=f;return 1}
    window.advanceFrame=(dt=80)=>{
      window.clockTime=Math.max(window.clockTime||0,performance.now())+dt
      frame(window.clockTime)
    }
  })
  await page.goto(new URL(file,import.meta.url).href)
  await page.evaluate(()=>document.fonts.ready)
  return page
}
const click=(p,id)=>p.evaluate(id=>document.getElementById(id).click(),id)
const read=(p,id)=>p.locator('#'+id).textContent()
const checkMode=async(p,m)=>assert.equal(await p.locator('#game').getAttribute('data-mode'),m)
async function shot(p,label){
  if(process.env.CHASE_SHOTS)
    await p.screenshot({path:join(process.env.CHASE_SHOTS,label+'.png'),animations:'disabled'})
}

try{
  // Exercise the file shared with players via real touch events. No debug API.
  const touch=await pageFor('../chase.html',true)
  assert.equal(await touch.evaluate(()=>typeof window.probe),'undefined')
  const cdp=await touch.context().newCDPSession(touch)
  const swipe=async dx=>{
    for(const [type,x] of [['touchStart',195],['touchMove',195+dx],['touchEnd',null]])
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y:570}]})
  }
  await click(touch,'how')
  await checkMode(touch,'guide')
  await click(touch,'tracks')
  await checkMode(touch,'tracks')
  await click(touch,'closeHelp')
  await click(touch,'training')
  await click(touch,'practice')
  await checkMode(touch,'run')
  const pump=d=>touch.evaluate(d=>{
    for(let i=0;i<180&&+document.getElementById('metres').textContent<d;i++)advanceFrame()
  },d)
  await pump(615)
  await swipe(-88)
  await pump(622)
  await shot(touch,'touch')
  await click(touch,'hold')
  await checkMode(touch,'paused')
  await click(touch,'alternate')
  await checkMode(touch,'run')
  assert.equal(await read(touch,'metres'),'599')
  // Deliberately stay in the centre and test the training retry.
  await pump(775)
  await checkMode(touch,'lost')
  await click(touch,'action')
  await pump(619)
  assert.equal(await read(touch,'bossName'),'Тренировка')
  assert.equal(await touch.locator('.hearts .lost').count(),0)
  await click(touch,'hold')
  await click(touch,'home')
  assert.equal(await read(touch,'best'),'0')
  await touch.close()

  const p=await pageFor(previewURL('chase')+'?track=000042',false)
  await click(p,'action')
  await p.evaluate(()=>{
    let row=0,jumped=false,old
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.playUntil=(target,fail)=>{
      const r=probe.race
      if(old!==r){row=r.path.findIndex(e=>e.at>=r.d);jumped=false;old=r}
      for(let f=0;f<3100&&probe.mode==='run'&&r.d<target;f++){
        const next=r.path[row]
        if(next){
          const gap=next.at-r.d
          const wave=fail&&r.waves.find(w=>w.at===next.at&&w.round===fail)
          const lane=wave?wave.danger[0]:next.lane
          const flipped=!r.calm&&r.d>899&&r.d<1067
          if(gap<=10&&lane!==r.lane)press((lane>r.lane)!==flipped?'ArrowRight':'ArrowLeft')
          if(!jumped&&next.jump&&gap/r.speed<.475){press('Space');jumped=true}
          if(gap<=0){row++;jumped=false}
        }
        probe.frame(probe.last+(r.battle?50:80))
      }
      return [probe.mode,Math.floor(r.d),r.score,r.lives,r.defeated,r.hits,r.stars.length,r.time]
    }
  })
  const advance=(target,fail)=>p.evaluate(([d,f])=>playUntil(d,f),[target,fail])
  const step=n=>p.evaluate(n=>{for(let i=0;i<n;i++)probe.frame(probe.last+80)},n)
  for(const [d,label] of [[5,'theft'],[162,'storm'],[334,'wave'],[381,'firstClock'],[571,'clockHit'],[617,'round1'],[626,'throw'],[633,'hit'],[723,'retreat'],[898,'flip'],[969,'ceiling'],[1540,'spiral'],[1820,'round2'],[1843,'double'],[1996,'presents'],[2080,'final']]){
    const state=await advance(d)
    assert(state[1]>=d&&state[1]<=d+1,state.join(' '))
    assert.equal(state[3],3,state.join(' '))
    if(label)await shot(p,label)
    if(d===1843){
      for(const [width,height] of [[320,568],[568,320],[390,844],[864,486]]){
        await p.setViewportSize({width,height})
        const hud=await p.evaluate(()=>{
          const rect=q=>document.querySelector(q).getBoundingClientRect()
          const b=rect('#boss')
          const clear=q=>{const a=rect(q);return a.right<=b.left||a.left>=b.right||a.bottom<=b.top}
          return {fit:b.left>=0 && b.right<=innerWidth && b.width>0,
            clear:clear('.hudleft')&&clear('#hud .score'),hits:document.querySelectorAll('#hits i').length}
        })
        assert.deepEqual(hud,{fit:true,clear:true,hits:8},'Duel header at '+width+'×'+height)
      }
    }
    if(d===626){
      const readShot=()=>p.evaluate(()=>[probe.race.time,probe.race.d,probe.race.throwAt,probe.race.hits,probe.race.shot?.at])
      const before=await readShot()
      assert.equal(before[4],624)
      await click(p,'hold')
      await step(60)
      assert.deepEqual(await readShot(),before)
      await click(p,'action')
    }
  }
  const end=await advance(2100)
  assert.deepEqual(end.slice(0,6),['finish',2100,end[6],3,2,8])
  console.log('Chase complete',end)
  assert.deepEqual(await p.evaluate(()=>Array.from(window.parcelText).sort()),['WW','Zozo','Вамдекс'])
  console.log('Texture texts verified on the full course.')
  assert.deepEqual(await p.evaluate(()=>[probe.race.clockCount,probe.race.shields,probe.race.clears]),[9,3,8])
  await step(7)
  await shot(p,'zero')
  await step(10)
  await shot(p,'midnight') // 1.36 s, just after the clock strikes
  await step(11)
  await shot(p,'garlands')
  await step(15)
  await shot(p,'handoff')
  await step(11)
  await shot(p,'fireworks')
  await step(11)
  await checkMode(p,'finish') // 65 × 80 ms = 5.20 s
  await step(1)
  await checkMode(p,'won')
  assert.equal(await read(p,'trackCode'),'000042')
  await shot(p,'reward')
  await click(p,'action')
  assert.equal(await p.evaluate(()=>probe.race.seed),42)
  // Use only keyboard events to take the right-side impact on the first
  // van, then go left into the snowbank and try the same stretch again.
  const key=code=>p.keyboard.press(code)
  const reactionState=()=>p.evaluate(()=>{
    const r=probe.race
    return [r.collision?.reaction,r.lives,r.lane,r.x,r.d,r.time]
  })
  const coast=distance=>p.evaluate(distance=>{
    for(let i=0;i<80&&probe.race.d<distance&&probe.mode==='run';i++)probe.frame(probe.last+40)
  },distance)
  await advance(118)
  await coast(129.28)
  await step(1)
  const bounced=await reactionState()
  assert.deepEqual(bounced.slice(0,3),['van',2,0])
  assert(bounced[3]>0&&bounced[3]<2.65)
  await click(p,'hold')
  await step(18)
  assert.deepEqual(await reactionState(),bounced)
  await click(p,'action')
  await step(4)
  assert.equal((await reactionState())[3],0)
  await key('ArrowLeft')
  await coast(150.7)
  const bank=await reactionState()
  assert.deepEqual(bank.slice(0,3),['drift',1,-1])
  await shot(p,'snowbank')
  await click(p,'hold')
  await click(p,'alternate')
  await advance(118)
  await key('ArrowLeft')
  await coast(130.4)
  assert.deepEqual((await reactionState()).slice(0,3),['ice',2,0])
  await shot(p,'skid')
  console.log('Van pause and rebound, snowbank and slide after restart passed.')
  await click(p,'hold')
  await click(p,'alternate')
  const fail=await advance(850,1)
  assert.equal(fail[0],'crash')
  assert.equal(await p.evaluate(()=>probe.race.collision?.fatal),true)
  await step(8)
  await checkMode(p,'crash')
  await step(16)
  await checkMode(p,'lost')
  await click(p,'action')
  assert.equal(await read(p,'metres'),'599')
  assert.equal((await advance(791))[4],1)
  await click(p,'hold')
  await click(p,'home')
  await click(p,'training')
  await click(p,'practice')
  assert.equal((await advance(773))[0],'trained')
  await click(p,'action')
  await checkMode(p,'run')
  assert.equal(await read(p,'metres'),'0')
  console.log('Offline touch, practice, pause mid-throw, two fights, gift and checkpoint passed.')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
