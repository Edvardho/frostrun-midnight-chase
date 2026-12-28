import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tempDir,previewURL} from './workspace.mjs'

// Fixed-step capture of the actual animated viewport, including the HUD.
const dir=process.argv[2]||join(tempDir(),'movie')
const fps=60,seconds=15
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const cdp=await page.context().newCDPSession(page)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(previewURL('classic'))
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>{
    document.querySelector('#start').click()
    let turn=0,jumped=false,hit=false
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    const durations=new WeakMap()
    window.advance=delta=>{
      const r=probe.race
      const {at,lane,jump}=r.path[turn]
      // Stay on the left through the first charge, then collect the
      // magnet and use the next bat on the robot with the actual F key.
      if(at===90&&r.d>=71&&r.lane<0)press('ArrowRight')
      if(at!==69&&at-r.d<=8.4 && r.lane!==lane)press(r.lane<lane?'ArrowRight':'ArrowLeft')
      if(at===110&&r.d>=103.8&&!hit){press('KeyF');hit=true}
      if(at!==110&&!jumped&&jump&&(at-r.d)/r.speed<.44){press('Space');jumped=true}
      if(r.d>=at){turn++;jumped=false}
      probe.frame(probe.last+delta)
      for(const effect of document.getAnimations()){
        if(!durations.has(effect)){
          durations.set(effect,0)
          effect.pause()
        }
        const t=durations.get(effect)
        effect.currentTime=t
        durations.set(effect,t+delta)
      }
      return [Math.floor(r.d),r.score,r.lives,r.deflections]
    }
  })
  for(let i=0;i<seconds*fps;i++){
    const s=await page.evaluate(dt=>advance(dt),1000/fps)
    if(i%60===0)console.log(i,s)
    assert.equal(s[2],3)
    if(i===seconds*fps-1)assert.equal(s[3],2)
    const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
    writeFileSync(join(dir,'run_'+String(i).padStart(4,'0')+'.png'),Buffer.from(data,'base64'))
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
