// FROST_NATIVE=1 node test/capture-showcase.mjs <new-dir> [--width=1920] [--sample=12] [--twists]
// Render the in-game score afterwards
// with node test/music-preview.mjs <new-dir>/sound.wav <new-dir>/score.json.
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'

const {values,positionals}=parseArgs({allowPositionals:true,options:{
  finale:{type:'boolean'},en:{type:'boolean'},twists:{type:'boolean'},width:{type:'string',default:'1280'},sample:{type:'string',default:'1'}
}})
const [dir]=positionals,width=Number(values.width),sample=Number(values.sample)
assert(dir&&positionals.length===1,'Specify a fresh frame directory')
assert([1280,1600,1920].includes(width),'Expected a 16:9 width of 1280, 1600 or 1920')
assert(Number.isInteger(sample)&&sample>=1,'Sample every Nth frame, with N >= 1')
mkdirSync(dir)

// One run, six cuts in chronological order. Each cut lands on a downbeat.
const fps=30,tempo=156
assert(!(values.twists&&values.finale),'Pick one cut')
const sections=values.finale?[{label:'Frost City',at:2073.5,round:3,bars:1}]:values.twists?[
  {label:'Wave',at:298,chapter:1,round:0,bars:2},
  {label:'Lift',at:833,chapter:2,round:0,bars:2},
  {label:'Overhead',at:878,chapter:2,round:0,bars:3},
  {label:'Spiral',at:1493,chapter:3,round:0,bars:2}
]:[
  {label:'Special delivery',at:100,round:0,bars:2},
  {label:'Upside down',at:880,round:0,chapter:2,bars:2},
  {label:'Take the right turn',at:1462,round:0,bars:2},
  {label:'Spiral',at:1588,round:0,chapter:3,bars:2},
  {label:'Last snowball',at:1952,round:2,bars:2},
  // End on the final burst. Older comparison builds have a shorter handoff.
  {label:'Midnight',at:process.env.FROST_PREVIEW?2071:2096,round:3,bars:3}
]
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width,height:width*9/16},reducedMotion:'no-preference'})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto((process.env.FROST_PREVIEW?pathToFileURL(process.env.FROST_PREVIEW).href:previewURL(values.en?'english':'chase'))+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.evaluate(fps=>{
    document.querySelector('#action').click()
    const r=probe.race
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    const emit=r.emit
    let row=0,jumped=false,swung=false,frame=null
    window.cues=[]
    r.emit=(event,o)=>{
      if(frame!==null){
        const name=event==='win'?'midnight':event==='countdown'?'bell':
          event==='fork'?o.road:event==='shield'?event:o?.hitSound||event
        cues.push({name,time:frame/fps,index:r.streak})
      }
      emit(event,o)
    }
    // Follow the stars using ordinary input, with a single deliberate
    // interception of the yellow courier while the magnet is still active.
    function steer(){
      const next=r.path[row]
      if(!next)return
      const gap=next.at-r.d
      const attack=next.at===110
      const lane=attack?0:next.fork?next.fork-2:next.lane
      const inverted=r.d>899&&r.d<1067
      if(gap<=10&&lane!==r.lane)press((lane>r.lane)!==inverted?'ArrowRight':'ArrowLeft')
      if(attack){
        if(!swung&&gap<=5.2){press('KeyF');swung=true}
      }else if(!jumped&&next.jump&&gap/r.speed<=.45){press('Space');jumped=true}
      if(gap<=0){row++;jumped=false}
    }
    window.advance=number=>{
      frame=number
      if(probe.mode==='run')steer()
      const dt=1000/fps
      probe.frame(probe.last+dt)
      for(const effect of document.getAnimations()){
        if(effect.playState!=='paused'){effect.pause();effect.currentTime=0}
        effect.currentTime+=dt
      }
      return {d:r.d,lives:r.lives,score:r.score,mode:probe.mode}
    }
    window.seek=at=>{
      frame=null
      if(r.d>=at)throw Error('Overlapping clips at '+at)
      // Simulate every obstacle between takes. Allow time for camera
      // tracking and particles to settle at full frame rate before the cut.
      while(r.d<at-20&&probe.mode==='run'){steer();r.tick(.01)}
      while(r.d<at&&probe.mode==='run')advance(null)
      return [probe.mode,r.seed,r.lives]
    }
  },fps)
  let frame=0,bars=0
  for(const section of sections){
    const start=frame,end=Math.round((bars+=section.bars)*fps*4*60/tempo)+(values.finale?156:0)
    assert.deepEqual(await p.evaluate(d=>seek(d),section.at),['run',42,3])
    for(;frame<end;frame++){
      const state=await p.evaluate(f=>advance(f),frame)
      assert(state.lives===3&&['run','finish'].includes(state.mode),JSON.stringify(state))
      if(frame%sample===0||frame===end-1){
        const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,optimizeForSpeed:true})
        writeFileSync(join(dir,'turn_'+String(frame).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
      }
      if(frame===end-1)console.log(section.label,start,end-1,state)
      assert.deepEqual(errors,[])
    }
  }
  const cues=await p.evaluate(()=>window.cues)
  for(const name of values.finale?['midnight']:values.twists?['chapter']:['yellowSmash','sewer','bossHit','rescued','midnight'])
    assert(cues.some(c=>c.name===name),'Missing cue '+name)
  if(values.twists){
    assert.equal(cues.filter(c=>c.name==='chapter').length,3)
    if(!process.env.FROST_PREVIEW)assert.equal(cues.filter(c=>c.name==='grip').length,3)
  }else assert.deepEqual(await p.evaluate(()=>[probe.mode,probe.race.routes,probe.race.clockCount,probe.race.score,probe.race.defeated]),
    ['finish',['mall','fair','sewer'],9,416,2])
  // music-preview uses a 60 Hz timebase, regardless of the capture rate.
  writeFileSync(join(dir,'score.json'),JSON.stringify({sections,cues,frame:frame*60/fps}))
  console.log(frame+' frames at '+fps+' fps, '+cues.length+' effects')
}finally{await browser.close()}
