import {previewURL} from '../test/workspace.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Fixed steps on the real track, sampling four phrases of the in-game score.
const dir=process.argv[2]
assert(dir)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await p.goto(previewURL('warp'))
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(()=>{
    document.querySelector('#go').click()
    const l='ArrowLeft',r='ArrowRight',u='Space'
    const plan=[[46,l],[56,l],[78,u],[97,r],[159,l],[190,u],[231,l],[249,r],[256,u],[272,l],[290,l],[295,u],[318,r]]
    const race=probe.race
    const emit=race.emit
    window.cues=[]
    let current=null,stage=0
    race.emit=(type,o)=>{
      if(current!=null){
        const name={push:'swing',clear:'bell',clock:'magnet'}[type]||o?.hitSound||type
        cues.push({name,time:current/60,index:race.streak})
      }
      emit(type,o)
    }
    function step(dt,frame){
      current=frame
      if(plan.length&&plan[0][0]<=race.d){
        const code=plan.shift()[1]
        document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
      }
      probe.advance(dt)
      const phase=race.d<106?0:race.d<228?1:2
      if(current!=null&&phase!==stage)cues.push({name:'duel',time:current/60})
      stage=phase
    }
    window.seek=at=>{for(let i=0;i<200&&race.d<at-1e-5;i++)step(Math.min(.075,(at-race.d)/10),null)}
    window.playFrame=i=>step(1/60,i)
  })
  let frame=0,total=0
  const sections=[{round:0,bars:2,at:23},{round:1,bars:3,at:105},{round:1,bars:2,at:156},{round:2,bars:4,at:275}]
  for(const {at,bars} of sections){
    await p.evaluate(d=>seek(d),at)
    const end=Math.round((total+=bars)*60*4*60/156)
    for(;frame<end;frame++){
      await p.evaluate(i=>playFrame(i),frame)
      assert.deepEqual(errors,[])
      const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,optimizeForSpeed:true})
      writeFileSync(join(dir,'take_'+String(frame).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
    }
    console.log(await p.evaluate(()=>[probe.race.d,probe.race.bumps,probe.race.keys]))
  }
  assert.equal(await p.evaluate(()=>probe.race.keys),3)
  const cues=await p.evaluate(()=>window.cues)
  writeFileSync(join(dir,'score.json'),JSON.stringify({sections,cues,frame}))
  console.log(frame,cues.length)
}finally{await browser.close()}
