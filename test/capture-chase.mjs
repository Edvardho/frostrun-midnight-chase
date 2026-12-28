import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Highlights of one uninterrupted run. No spawning, changing the simulation
// or moving the camera. Each cut lines up with a bar of the game score.
const dir=process.argv[2]
assert(dir,'Specify a fresh frame directory')
mkdirSync(dir,{recursive:true})
const sections=[
  {at:333,round:0,chapter:1,bars:3},
  {at:617,round:1,bars:2},
  {at:873,round:0,chapter:2,bars:3},
  {at:955,round:0,chapter:2,bars:2},
  {at:1635,round:0,chapter:3,bars:3},
  {at:1830,round:2,bars:2},
  // Four bars include the last 14 m, the full celebration and reward reveal.
  {at:2086,round:3,bars:4}
]
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase')+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(()=>{
    document.querySelector('#action').click()
    window.cues=[]
    const r=probe.race
    let row=0,jumped=false,frame=null
    const emit=r.emit
    r.emit=(event,o)=>{
      if(frame!=null){
        const name=event==='win'?'midnight':event==='countdown'?'bell':o?.hitSound||event
        cues.push({name,time:frame/60,index:r.streak})
      }
      emit(event,o)
    }
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.advance=(dt,number=null)=>{
      frame=number
      const next=r.path[row]
      if(next){
        const gap=next.at-r.d
        const inverted=r.d>899&&r.d<1067
        if(gap<=10&&r.lane!==next.lane)press((next.lane>r.lane)!==inverted?'ArrowRight':'ArrowLeft')
        if(!jumped&&next.jump&&gap/r.speed<.475){press('Space');jumped=true}
        if(gap<=0){row++;jumped=false}
      }
      probe.frame(probe.last+dt)
      for(const effect of document.getAnimations()){
        if(effect.playState!=='paused'){effect.pause();effect.currentTime=0}
        effect.currentTime+=dt
      }
      return [r.d,r.lives,r.clockCount,r.score,probe.mode]
    }
  })
  let frame=0,total=0
  for(const {at,bars} of sections){
    const end=Math.round((total+=bars)*60*4*60/156)
    await p.evaluate(d=>{for(let i=0;i<1300&&probe.race.d<d-1e-4;i++){
      const r=probe.race
      advance(Math.min(r.battle?50:80,Math.max(1,(d-r.d)*1000/r.speed)))
    }},at)
    for(;frame<end;frame++){
      const s=await p.evaluate(frame=>advance(1000/60,frame),frame)
      assert(s[1]===3&&s[0]>=at,s.join(' '))
      if(frame===end-1)console.log(frame,s)
      const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,optimizeForSpeed:true})
      writeFileSync(join(dir,'take_'+String(frame).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
      assert.deepEqual(errors,[])
    }
  }
  const cues=await p.evaluate(()=>window.cues)
  assert.deepEqual(await p.evaluate(()=>[probe.mode,probe.race.clockCount,probe.race.score,probe.race.defeated]),['won',9,416,2])
  writeFileSync(join(dir,'score.json'),JSON.stringify({sections,cues,frame}))
  console.log(frame+' frames, '+cues.length+' effects')
}finally{await browser.close()}
