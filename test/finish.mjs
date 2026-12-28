import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tempDir,previewURL} from './workspace.mjs'

// Fixed render intervals with real input handlers, WebGL drawing and scoring.
// Only the test build exposes the route. No hooks are shipped in index.html.
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:640,height:400}})
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const prefix=process.env.FROST_SHOTS||join(tempDir(),'fr')
const shot=async label=>page.screenshot({path:prefix+'-'+label+'.png',animations:'disabled'})
try{
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(previewURL('classic'))
  await page.evaluate(()=>document.fonts.ready)
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
  await click('how')
  await shot('guide')
  await click('action')
  await page.evaluate(()=>{for(let i=0;i<6;i++)probe.frame(probe.last+80)})
  assert.deepEqual(await page.evaluate(()=>[probe.race.d,probe.race.time,probe.race.score]),[0,0,0])
  await page.evaluate(()=>{
    let i=0, jumped=false
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.advance=limit=>{
      const r=probe.race
      while(!r.done && r.d<limit){
        const {at,lane,jump}=r.path[i] || {at:584,lane:0,jump:false}
        if(at-r.d<=9 && r.lane!==lane)press(r.lane<lane?'ArrowRight':'ArrowLeft')
        if(!jumped && jump && (at-r.d)/r.speed<.48){press('Space');jumped=true}
        if(r.d>=at){i++;jumped=false}
        probe.frame(probe.last+80)
        if(r.time>60)throw new Error('timeout')
      }
      return [probe.mode, r.d, r.lives, r.score]
    }
  })
  for(const [d,label] of [[15,'dodge'],[45,'jump'],[101,'bike'],[122,'ice'],[309],[475],[600]]){
    const status=await page.evaluate(d=>window.advance(d),d)
    console.log(...status)
    if(label)await shot(label)
    assert.equal(status[2],3)
    if(d===600)assert.deepEqual(status,['finish',600,3,130])
  }
  await page.evaluate(()=>{for(let i=0;i<21;i++)probe.frame(probe.last+80)})
  await shot('santa')
  await page.evaluate(()=>{for(let i=0;i<21;i++)probe.frame(probe.last+80)})
  await shot('won')
  assert.equal(await page.evaluate(()=>probe.mode),'won')
  await click('action')
  assert.deepEqual(await page.evaluate(()=>[probe.mode,probe.race.d,probe.race.score,probe.race.lives]),['run',0,0,3])
  await page.evaluate(()=>probe.frame(probe.last+30))
  assert(await page.evaluate(()=>probe.race.d>0),'Retry must start running immediately')
  for(const action of ['ArrowLeft','Space','reduce']){
    await page.emulateMedia({reducedMotion:action==='reduce'?'reduce':'no-preference'})
    await page.reload()
    await click('start')
    if(action!=='reduce')await page.keyboard.press(action)
    const result=await page.evaluate(()=>{
      probe.frame(probe.last+50)
      const r=probe.race
      return [r.d>0,r.lane,r.y>0,document.querySelector('#hud').classList.contains('waiting')]
    })
    assert.deepEqual(result,[true,action==='ArrowLeft'?-1:0,action==='Space',false])
  }
  assert.deepEqual(errors,[])
  console.log('Greeting, skip, reduced motion, victory, reward scene and replay verified')
}finally{await browser.close()}
