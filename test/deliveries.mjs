import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Sample real keyboard inputs on track 42, without changing the race,
// granting a bat, spawning a target or moving the camera.
const left='ArrowLeft',right='ArrowRight',jump='Space'
const charge=[[14,left],[41.9,jump]]
const ride=[...charge,[71,right],[82,right]]
const cases=[
  ['yellowBump',12,[]],
  ['yellowSmash',96,[...ride,[101,left]]],
  ['blueBump',58,[[14,left],[25,right],[37,left],[41.9,jump]]],
  ['blueSmash',56,[...charge,[64.3,'KeyF']]],
  ['robotBump',96,[...ride,[93,left],[101,right]]],
  ['robotSmash',96,[...ride,[104.2,'KeyF']]]
]
const movie=process.argv.includes('--movie')
const mobile=process.argv.includes('--portrait')
const reduced=process.argv.includes('--reduce')
const dir=process.env.DELIVERY_SHOTS
if(dir)mkdirSync(dir,{recursive:true})
if(movie)assert(dir)
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  if(!movie){
    const bundle=await build({entryPoints:[fileURLToPath(new URL('delivery-poses.js',import.meta.url))],
      write:false,bundle:true,format:'iife',globalName:'Poses'})
    const poses=await browser.newPage({offline:true})
    await poses.addScriptTag({content:bundle.outputFiles[0].text})
    assert(await poses.evaluate(()=>Poses.verify()))
    await poses.close()
    console.log('Backpack, parcel count, robot face and rig reuse passed.')
  }
  const p=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,
    reducedMotion:reduced?'reduce':'no-preference',
    viewport:mobile?{width:390,height:844}:movie?{width:1280,height:720}:{width:864,height:486}})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase')+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(()=>{
    document.querySelector('#action').click()
    window.events=[]
    let inputs,index,frame,hitTime,name
    window.take=(seq,d)=>{
      if(inputs){
        document.querySelector('#hold').click()
        document.querySelector('#alternate').click()
      }
      inputs=seq
      index=0
      frame=null
      name=''
      hitTime=Infinity
      const r=probe.race
      const emit=r.emit
      r.emit=(event,obj)=>{
        if(frame!==null){
          const sound=obj?.hitSound||event
          events.push({name:sound,time:frame/60,index:r.streak})
          if(event==='smash'||event==='hit'){
            name=sound
            hitTime=r.time
          }
        }
        emit(event,obj)
      }
      for(let f=0;f<350&&r.d<d;f++)advance(65,null)
      return [probe.mode,r.d,r.lives,r.deflections,r.seed]
    }
    window.advance=(dt,number)=>{
      frame=number
      const r=probe.race
      while(index<inputs.length&&inputs[index][0]<=r.d){
        const code=inputs[index++][1]
        document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
      }
      probe.frame(probe.last+dt)
      for(const effect of document.getAnimations()){
        if(effect.playState!=='paused'){effect.pause();effect.currentTime=0}
        effect.currentTime+=dt
      }
      return [probe.mode,r.d,r.lives,r.deflections,r.time-hitTime,name]
    }
  })
  let frame=0,bar=0
  for(const [effect,d,seq] of cases){
    const before=await p.evaluate(([seq,d])=>take(seq,d),[seq,d])
    assert.equal(before[0],'run')
    assert(before[1]>=d&&before[1]<d+1)
    assert.equal(before[4],42)
    let target=0,state
    const frames=[.1,.21,.33,.46,.59,.72,.87,1.08]
    const end=Math.round((bar+=2)*60*4*60/156)
    for(;frame<end;){
      const step=movie?1:Math.min(3,end-frame)
      state=await p.evaluate(([n,f])=>advance(n*1000/60,f),[step,frame])
      assert.deepEqual(errors,[])
      assert.equal(state[0],'run')
      const sample=state[4]>=frames[target]
      if(dir&&(sample||movie)){
        const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:movie?97:92,optimizeForSpeed:true})
        const image=Buffer.from(data,'base64')
        if(movie)writeFileSync(join(dir,'take_'+String(frame).padStart(4,'0')+'.jpg'),image)
        if(sample)writeFileSync(join(dir,effect+target+'.jpg'),image)
      }
      if(sample){
        assert.equal(state[5],effect)
        if(!movie&&target===2){
          const stamp=()=>p.evaluate(()=>[probe.race.time,probe.race.d,probe.race.lives,probe.race.deflections])
          const paused=await stamp()
          await p.evaluate(()=>{
            document.querySelector('#hold').click()
            for(let i=0;i<20;i++)probe.frame(probe.last+80)
          })
          assert.deepEqual(await stamp(),paused)
          await p.evaluate(()=>document.querySelector('#action').click())
        }
        target++
      }
      frame+=step
    }
    assert.equal(target,frames.length)
    const bat=effect.endsWith('Smash')
    const hits=await p.evaluate(()=>probe.race.hazards.filter(o=>o.contact!==undefined).map(o=>[o.kind,o.at]))
    assert.equal(state[2],before[2]-(bat?0:1),effect+' '+JSON.stringify(hits))
    assert.equal(state[3],before[3]+(bat?1:0))
    console.log(effect,'ok',state[1].toFixed(1)+'m')
  }
  const cues=await p.evaluate(()=>window.events)
  assert.deepEqual(cues.filter(c=>/Bump|Smash/.test(c.name)).map(c=>c.name),cases.map(c=>c[0]))
  if(dir)writeFileSync(join(dir,'score.json'),JSON.stringify({sections:[{round:0,bars:bar}],cues,frame}))
  console.log(frame+' frames, '+cues.length+' effects',mobile?'portrait':'landscape',reduced?'reduced motion':'full motion')
}finally{await browser.close()}
