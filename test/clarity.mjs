import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tempDir,previewURL} from './workspace.mjs'
const label=process.argv[2]||'clarity-'
assert(!/[\\/]/.test(label),'Pass a filename label without path separators. Set FROST_SHOTS for the output prefix.')
const prefix=process.env.FROST_SHOTS||join(tempDir(),'fr')
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900},deviceScaleFactor:2,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(previewURL('classic'))
  await page.evaluate(()=>document.querySelector('#start').click())
  for(const [i,t] of [.36,1.52,2.51,4.14].entries()){
    const data=await page.evaluate(t=>{
      const r=probe.race
      r.d=9;r.time=1.1;r.step=t
      probe.frame(probe.last+1)
      const c=document.querySelector('canvas')
      return [c.width,c.height,probe.info.render.triangles]
    },t)
    if(i===0)console.log(data)
    await page.screenshot({path:prefix+'-'+label+i+'.png',clip:{x:565,y:438,width:298,height:370},animations:'disabled'})
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
