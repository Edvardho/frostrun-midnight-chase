// FROST_NATIVE=1 node test/impact-browser.mjs [new-dir] [--types=robot,barrier,snow]
// Add --movie for 60 JPEGs per type at 30 fps, or omit new-dir to test only.
// --fatal starts on one heart. --queue exercises steering and buffered jumps.
// --reduce sets the OS preference. --calm uses the game's own setting.
// FROST_PREVIEW=/path/to/old.html and --baseline allow pre-reaction comparisons.
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {kinds,LANE} from '../src/race.js'

const all=[...Object.keys(kinds),'snow']
const formerlyGeneric=['yellow','blue','robot','barrier']
// Greatest hip or chest rotation, ignoring the equivalent quaternion -q.
function angle(a,b){
  return Math.max(...a.map((q,i)=>{
    const dot=q.reduce((sum,v,j)=>sum+v*b[i][j],0)
    return 2*Math.acos(Math.min(1,Math.abs(dot)))
  }))
}
const {values:opts,positionals}=parseArgs({allowPositionals:true,options:{
  types:{type:'string',default:all.join(',')},movie:{type:'boolean'},fatal:{type:'boolean'},
  queue:{type:'boolean'},reduce:{type:'boolean'},calm:{type:'boolean'},baseline:{type:'boolean'}
}})
const [dir]=positionals,types=opts.types.split(',')
assert(positionals.length<=1&&(!opts.movie||dir),'Specify a fresh output directory for --movie')
assert(!opts.queue||!opts.fatal,'Run --queue and --fatal separately')
assert(types.every(t=>all.includes(t))&&new Set(types).size===types.length,'Choose distinct types from '+all)
if(dir)mkdirSync(dir)
const url=process.env.FROST_PREVIEW?pathToFileURL(process.env.FROST_PREVIEW):new URL(previewURL('chase'))
url.search='track=000042'
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},
    reducedMotion:opts.reduce?'reduce':'no-preference'})
  const cdp=await page.context().newCDPSession(page)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(calm=>{
    window.requestAnimationFrame=()=>1
    let seed=42
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    if(calm)localStorage.setItem('frostrun.chase.calm','on')
    // Three's observer exposes the actual drawn rig without patching the bundle.
    window.__THREE_DEVTOOLS__=new EventTarget()
    window.scenes=[]
    __THREE_DEVTOOLS__.addEventListener('observe',e=>{if(e.detail.isScene)scenes.push(e.detail)})
  },!!opts.calm)
  await page.goto(url.href)
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(({fatal,queue})=>{
    const click=id=>document.getElementById(id).click()
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    click('action')
    const runner=scenes.map(s=>s.getObjectByName('Runner')).find(Boolean)
    const hips=runner.children[0],chest=hips.children[0]
    const dt=1000/30
    function advance(){
      probe.frame(probe.last+dt)
      for(const effect of document.getAnimations()){
        if(effect.playState!=='paused'){effect.pause();effect.currentTime=0}
        effect.currentTime+=dt
      }
    }
    window.take=kind=>{
      // Restart to skip the one-off greeting. Keep the actual geometry, hit
      // volumes, incoming speed and lane movement. Isolate a single crossing.
      if(probe.mode==='lost')click('action')
      else {click('hold');click('alternate')}
      const r=probe.race
      const snow=kind==='snow',van=kind.startsWith('van')
      const lane=van?(kind==='vanWW'?1:-1):0
      const target=snow?r.waves.find(w=>!w.round&&w.danger.includes(0)):
        {...r.hazards.find(h=>h.kind===kind),at:110,lane}
      const contact=target.at-(snow?1.12:target.depth/target.motion)
      r.waves=snow?[target]:[]
      r.hazards=r.hazards.filter(h=>h.at>contact+32)
      if(!snow)r.hazards.unshift(target)
      r.pickups=r.pickups.filter(p=>p.at>contact+32)
      r.stars=r.stars.filter(s=>s.at>contact+16)
      r.lives=fatal?1:3
      r.d=contact-.9*r.speedAt(contact)
      r.time=9
      const emit=r.emit
      let frame=-1,hitFrame,hitAt,turned=false,jump=false
      const events=[]
      r.emit=(event,obj)=>{
        if(event==='hit'||event==='slip'){
          hitFrame=frame
          hitAt=r.time
          if(obj.kind!==kind||r.d<contact||r.d-contact>.12)throw Error('Wrong contact '+obj.kind+' '+r.d)
        }
        events.push(event)
        emit(event,obj)
      }
      if(lane)press(lane>0?'ArrowRight':'ArrowLeft')
      for(let i=0;i<12;i++)advance()
      window.nextFrame=()=>{
        frame++
        const age=r.time-hitAt
        if(queue&&age>=.09&&!turned){
          press(lane>0?'ArrowLeft':'ArrowRight')
          turned=true
        }
        const ground=r.collision?.groundedAt
        if(queue&&age>=Math.max(.05,(ground||.46)-.13)&&!jump){
          press('Space')
          jump=true
          if(ground&&(!r.jumpOnRise||r.y))throw Error('Jump not queued for '+kind)
        }
        advance()
        const pose=[hips.quaternion.toArray(),chest.quaternion.toArray()]
        if(!runner.visible||![...pose.flat(),...chest.matrixWorld.elements,r.x,r.y,r.d].every(Number.isFinite))
          throw Error('Invalid runner pose at '+kind+' '+frame)
        return {mode:probe.mode,hitFrame,lives:r.lives,pose}
      }
      window.finishTake=()=>{
        // A queued jump may land after the end of the clip.
        if(queue)for(let i=0;i<20;i++)nextFrame()
        const hit=r.collision
        return {events,hit,age:r.time-hitAt,d:r.d,lane:r.lane,x:r.x,y:r.y,immune:r.immune,
          slip:r.slip,done:r.done,contact:snow?target.hit:target.contact===hitAt,
          expectedLane:queue?(lane>0?-1:1):0}
      }
      return [probe.mode,r.seed,r.calm]
    }
  },opts)
  const samples=[0,15,19,25,31,39,51]
  const traces=new Map()
  let frame=0
  for(const kind of types){
    assert.deepEqual(await page.evaluate(k=>take(k),kind),['run',42,!!(opts.calm||opts.reduce)])
    const poses=[]
    for(let i=0;i<60;i++,frame++){
      const s=await page.evaluate(()=>nextFrame())
      assert.deepEqual(errors,[])
      assert.equal(s.hitFrame,i<15?undefined:15,kind+' contact frame '+i)
      assert.equal(s.lives,(opts.fatal?1:3)-Number(i>=15),kind+' hearts at '+i)
      if(!opts.fatal||i<15)assert.equal(s.mode,'run')
      else if(i===15)assert.equal(s.mode,'crash')
      else if(i===59)assert.equal(s.mode,'lost')
      if(i>=15&&i<=33)poses.push(s.pose)
      if(dir&&(opts.movie||samples.includes(i))){
        const name=opts.movie?'turn_'+String(frame).padStart(4,'0')+'.jpg':kind+'-'+String(i).padStart(2,'0')+'.png'
        const {data}=await cdp.send('Page.captureScreenshot',opts.movie?
          {format:'jpeg',quality:96,optimizeForSpeed:true}:{format:'png'})
        writeFileSync(join(dir,name),Buffer.from(data,'base64'))
      }
    }
    const s=await page.evaluate(()=>finishTake())
    const peak=Math.max(...poses.map(p=>angle(p,poses[0])))
    assert(s.contact,kind+' missing physical contact')
    assert.deepEqual(s.events.filter(e=>['hit','slip','lose'].includes(e)),
      [kind==='ice'?'slip':'hit',...(opts.fatal?['lose']:[])])
    assert.equal(s.done,!!opts.fatal)
    if(s.hit||!opts.baseline||!formerlyGeneric.includes(kind)){
      assert.equal(s.hit?.kind,kind,'Missing reaction for '+kind)
      assert.equal(s.hit.fatal,!!opts.fatal)
      assert(s.hit.reaction&&s.hit.duration>0)
      if(!opts.reduce&&!opts.calm)assert(peak>.07,kind+' torso stayed still')
      if(!opts.fatal)assert(s.age>s.hit.duration&&s.d>s.hit.d)
    }
    // Compare the rig directly. A different obstacle animation, lane offset
    // or hit label must not count as a different pose for the runner.
    if(formerlyGeneric.includes(kind)&&!opts.reduce&&!opts.calm&&!opts.queue){
      for(const [other,previous] of traces){
        const difference=Math.max(...poses.map((p,i)=>angle(p,previous[i])))
        if(!opts.baseline)assert(difference>.1,kind+' and '+other+' use the same torso reaction')
        console.log(other,'vs',kind,'max angle',difference.toFixed(3),'rad')
      }
      traces.set(kind,poses)
    }
    if(!opts.fatal){
      assert.deepEqual([s.lane,s.x,s.y,s.immune,s.slip],[s.expectedLane,s.expectedLane*LANE,0,0,0])
      if(opts.queue)assert.deepEqual(s.events.filter(e=>e==='jump'||e==='land'),['jump','land'])
    }else assert.equal(s.age,0,'Physics advanced after losing the last heart')
    console.log(kind,s.hit?.reaction||'generic','frames',frame-60,frame-1,'peak joint angle',peak.toFixed(3),'rad')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
