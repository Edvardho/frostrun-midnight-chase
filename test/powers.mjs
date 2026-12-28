import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tempDir,previewURL} from './workspace.mjs'

// Fixed render intervals. All movement, attacks and pauses use the real controls.
const prefix=process.env.FROST_SHOTS||join(tempDir(),'fr')
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  for(const mobile of [false,true]){
    const errors=[]
    const page=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,
      viewport:mobile?{width:390,height:844}:{width:1280,height:720}})
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=async label=>page.screenshot({path:prefix+'-'+(mobile?'touch-':'')+label+'.png',animations:'disabled'})
    const key=code=>page.keyboard.press(code)
    const advance=async (d,label)=>{
      const state=await page.evaluate(d=>{
        const r=probe.race
        for(let i=0;i<320 && !r.done&&r.d<d;i++)probe.frame(probe.last+(d-r.d>2.8?60:16.667))
        return {d:r.d,lives:r.lives,bat:r.bat,hits:r.deflections,magnet:r.magnet,y:r.y,score:r.score,streak:r.streak}
      },d)
      assert.deepEqual(errors,[])
      assert(state.d>=d)
      if(label)await shot(label)
      return state
    }
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
    await page.goto(previewURL('classic'))
    await page.evaluate(()=>document.fonts.ready)
    await page.evaluate(()=>document.getElementById('how').click())
    await shot('rules')
    await page.evaluate(()=>document.getElementById('action').click())
    await advance(14)
    await key('ArrowLeft')
    await advance(26,'bat')
    assert((await advance(36,'carry')).bat)
    await key('f')
    assert((await advance(41)).bat)
    await key('Space')
    await advance(46,'vault')
    await advance(54,'bike-bat')
    await advance(67.8)
    const hit=await advance(69.25,'swat')
    assert.deepEqual([hit.bat,hit.lives,hit.hits],[false,3,1])
    await advance(70.4,'deflect')
    await key('ArrowRight')
    await advance(73.5,'magnet')
    assert((await advance(80)).magnet>5)
    // Let the magnet pull the first stars across two lanes.
    const stars=(await advance(87,'pull')).score
    assert(stars>hit.score)
    await key('ArrowRight')
    const second=await advance(104,'robot-bat')
    assert(second.bat)
    assert.equal(second.lives,3)
    await key('p')
    const frozen=await page.evaluate(()=>{
      const stamp=()=>[probe.race.d,probe.race.time,probe.race.magnet,probe.race.bat,probe.race.score,probe.race.immune]
      const before=stamp()
      for(let i=1;i<=110;i++)probe.frame(probe.last+i*80)
      return [probe.mode,before,stamp()]
    })
    assert.equal(frozen[0],'paused')
    assert.deepEqual(frozen[1],frozen[2])
    assert.equal(frozen[1][2],second.magnet)
    assert(frozen[1][3])
    await key('p')
    const resumed=await advance(104.35)
    assert(resumed.bat&&resumed.magnet>second.magnet-.1)
    if(mobile)await page.touchscreen.tap(...await page.locator('#batButton').evaluate(b=>{
      const r=b.getBoundingClientRect()
      return [r.left+r.width/2,r.top+r.height/2]
    }))
    else await key('f')
    assert(!(await advance(104.7)).bat)
    await advance(106,'pulse')
    await advance(107.7,'robot-hit')
    const saved=await advance(112)
    assert.equal(saved.hits,2)
    assert.equal(saved.lives,3)
    await key('Space')
    assert((await advance(115)).y>1)
    if(mobile){
      const session=await page.context().newCDPSession(page)
      for(const type of ['touchStart','touchMove','touchEnd'])await session.send('Input.dispatchTouchEvent',{
        type,touchPoints:type==='touchEnd'?[]:[{x:175,y:type==='touchStart'?250:385}]
      })
    }else await key('ArrowDown')
    assert.equal((await advance(118)).y,0)
    const hurt=await advance(132,'chain')
    assert.equal(hurt.lives,2)
    assert(hurt.streak<=1) // a final star may arrive after the hit
    console.log(mobile?'touch':'keyboard',saved)
    await page.close()
  }
}finally{await browser.close()}
