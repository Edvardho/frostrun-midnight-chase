// Record all three junctions during a single run, using normal player controls.
// node test/capture-forks.mjs <empty directory>
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {FORKS} from '../src/chapters.js'

const dir=process.argv[2]
assert(dir,'Specify a fresh frame directory')
mkdirSync(dir)
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase')+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(()=>{
    document.querySelector('#action').click()
    const r=probe.race
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    let i=0,jumped=false
    window.goTo=target=>{
      for(let j=0;j<24000&&probe.mode==='run';j++){
        const row=r.path[i]
        if(row){
          const lane=row.fork?row.fork-2:row.lane,gap=row.at-r.d
          if(gap<=(row.fork?11.8:10)&&lane!==r.lane)press((lane>r.lane)!==(r.d>899&&r.d<1067)?'ArrowRight':'ArrowLeft')
          if(!jumped&&row.jump&&gap/r.speed<=.45){press('ArrowUp');jumped=true}
          if(gap<=0){i++;jumped=false}
        }
        if(target&&r.d<target-.7)r.tick(.01)
        else{
          const dt=1000/30
          probe.frame(probe.last+dt)
          for(const a of document.getAnimations()){
            if(a.playState!=='paused'){a.pause();a.currentTime=0}
            a.currentTime+=dt
          }
          if(!target||r.d>=target)break
        }
      }
      return {d:r.d,lives:r.lives,routes:r.routes,mode:probe.mode}
    }
  })
  let frame=0
  for(const gate of FORKS){
    let state=await p.evaluate(at=>goTo(at-32),gate.at)
    const start=frame
    while(state.d<gate.at+26){
      state=await p.evaluate(()=>goTo())
      assert(state.lives===3&&state.mode==='run'&&frame-start<220,JSON.stringify(state))
      const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,optimizeForSpeed:true})
      writeFileSync(join(dir,'turn_'+String(frame++).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
      assert.deepEqual(errors,[])
    }
    console.log(start,frame,state)
  }
  assert.deepEqual(await p.evaluate(()=>probe.race.routes),['mall','fair','sewer'])
}finally{await browser.close()}
