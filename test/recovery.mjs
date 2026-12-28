import assert from 'node:assert/strict'
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
const p=await browser.newPage({offline:true,viewport:{width:720,height:480},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const step=(count=1)=>p.evaluate(n=>{for(let i=0;i<n;i++)probe.frame(probe.last+60)},count)
const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
const read=()=>p.evaluate(()=>{
  const r=probe.race
  return [r.time,r.d,r.lives,r.score,r.x,r.y,r.seed,r.bat,r.magnet,r.immune,r.swingAt,r.lane]
})
const mode=()=>p.evaluate(()=>probe.mode)
async function lose(){
  await p.evaluate(()=>new Promise((resolve,reject)=>{
    const canvas=document.getElementById('view')
    const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    if(!ext){reject(new Error('WEBGL_lose_context unavailable'));return}
    window.ext=ext
    const timeout=setTimeout(()=>reject(new Error('webglcontextlost timeout')),5000)
    canvas.addEventListener('webglcontextlost',()=>{clearTimeout(timeout);resolve()},{once:true})
    ext.loseContext()
  }))
}
async function restore(){
  await p.evaluate(()=>new Promise((resolve,reject)=>{
    const canvas=document.getElementById('view')
    const timeout=setTimeout(()=>reject(new Error('webglcontextrestored timeout')),5000)
    canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(timeout);resolve()},{once:true})
    window.ext.restoreContext()
  }))
  await step()
  assert.equal(await p.evaluate(()=>document.getElementById('view').getContext('webgl2').isContextLost()),false)
}
async function cycle(expected){
  const before=await read()
  await lose()
  assert(await p.locator('#recovery').isVisible())
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Space')
  await p.keyboard.press('F')
  await p.keyboard.press('p')
  await step(190)
  assert.deepEqual(await read(),before)
  assert.equal(await mode(),expected)
  await restore()
  assert.deepEqual(await read(),before)
  if(expected==='finish'||expected==='crash'){
    assert(await p.locator('#recoverAction').isEnabled())
    await click('recoverAction')
  }
  assert(await p.locator('#recovery').isHidden())
  assert.equal(await mode(),expected)
  console.log('Restored',expected,Math.floor(before[1]),'m, lives',before[2],'bat',before[7],'magnet',before[8])
}
try{
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await p.goto(previewURL('classic')+'?track=100')
 await click('action')
 await step(10)
 await cycle('paused')
 await cycle('paused')
 await click('action')
 await p.evaluate(()=>{
   const r=probe.race
   let jumped=false
   const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
   for(let i=0;i<220&&r.d<100;i++){
     if(r.d>=14&&r.d<23&&r.lane===0)press('ArrowLeft')
     if(r.d>=41.5&&!jumped){press('Space');jumped=true}
     if(r.d>=71&&r.lane===-1)press('ArrowRight')
     if(r.d>=82&&r.lane===0)press('ArrowRight')
     probe.frame(probe.last+60)
   }
 })
 const status=await read()
 assert(status[7]&&status[8]>1&&status[2]===3)
 await cycle('paused')
 await click('action')
 await step(2)
 assert((await read())[1]>status[1])
 await p.evaluate(()=>{probe.race.d=599.7})
 await step(6)
 await cycle('finish')
 await step(55)
 await cycle('won')
 await click('action')
 await p.evaluate(()=>{for(let i=0;i<200&&probe.mode==='run';i++)probe.frame(probe.last+70)})
 await cycle('crash')
 await step(12)
 await cycle('lost')
 await click('action')
 await step(6)
 await lose()
 await click('recoverHome')
 assert.equal(await mode(),'menu')
 // A new route can be requested while the previous context is still lost.
 await click('tracks')
 await p.evaluate(()=>document.getElementById('trackInput').value='007700')
 await click('action')
 assert.equal(await mode(),'paused')
 assert.equal(await p.evaluate(()=>localStorage.getItem('frostrun.track')),'007700')
 assert.deepEqual((await read()).slice(1,9),[0,3,0,0,0,7700,false,0])
 await restore()
 assert(await p.locator('#recovery').isHidden())
 assert.equal(await mode(),'paused')
 assert.equal(await p.locator('#trackCode').textContent(),'007700')
 await click('action')
 await step(8)
 assert.equal(await mode(),'run')
 assert.deepEqual(errors,[])
 console.log('FR-01: no movement or charge loss while graphics unavailable; menu escape passed')
}finally{await browser.close()}
