import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {FORKS,junction} from '../src/chapters.js'

const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1152,height:648},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase')+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  const click=q=>p.locator(q).dispatchEvent('click')
  async function resize(size){
    await p.setViewportSize(size)
    await p.waitForFunction(()=>probe.camera.aspect===innerWidth/innerHeight,null,{polling:15,timeout:4000})
  }
  const shot=async label=>{
    assert.deepEqual(errors,[])
    assert.equal(await p.locator('#hatchFX, #fork, #exits').count(),0)
    if(process.env.CHASE_SHOTS)await p.screenshot({path:join(process.env.CHASE_SHOTS,label+'.png')})
  }
  await click('#action')
  const roads=['mall','fair','sewer']
  await p.evaluate(()=>{
    let i=0,jumped=false
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.follow=(d)=>{
      const r=probe.race
      // Step the simulation directly between the gates. Render at a normal
      // frame rate through each decision, including the open tunnel slope.
      for(let f=0;r.d<d&&probe.mode==='run'&&f<24000;f++){
        const row=r.path[i]
        if(row){
          const gap=row.at-r.d
          const lane=row.fork?row.fork-2:row.lane
          const flip=r.d>899&&r.d<1067
          if(gap<=12&&lane!==r.lane)press((lane>r.lane)!==flip?'ArrowRight':'ArrowLeft')
          if(row.jump&&!jumped&&gap/r.speed<=.45){press('ArrowUp');jumped=true}
          if(gap<=0){i++;jumped=false}
        }
        if(d-r.d<1.6||row?.fork&&row.at-r.d<16)probe.frame(probe.last+40)
        else r.tick(.01)
      }
      return [probe.mode,r.d,r.lives,r.routes]
    }
  })
  async function go(target){
    const [mode,d,lives,choices]=await p.evaluate(d=>follow(d),target)
    assert.deepEqual(errors,[])
    assert.equal(mode,'run')
    assert(d>=target)
    assert.equal(lives,3)
    assert.deepEqual(choices,roads.slice(0,FORKS.filter(f=>f.at<=d).length))
    return d
  }
  for(const [i,gate] of FORKS.entries()){
    const {at}=gate
    // Compare with normal running on the same display. Allow the usual
    // jump, landing and speed response but no zoom or overhead preview.
    const reference=new Map()
    async function checkView(offset){
      const {width}=p.viewportSize()
      const pose=await p.evaluate(()=>{
        const {position,rotation,fov}=probe.camera
        return {height:position.y,depth:position.z,pitch:rotation.x,yaw:rotation.y,fov}
      })
      if(offset===-34)reference.set(width,pose)
      const normal=reference.get(width)
      const label=width+' px at '+(at+offset)+' m'
      for(const [key,limit] of Object.entries({height:.5,pitch:.02,fov:2.1})){
        assert(Math.abs(normal[key]-pose[key])<limit,label+' '+key+' '+normal[key]+' -> '+pose[key])
      }
      if(offset<0||i===1){
        assert(Math.abs(normal.depth-pose.depth)<.26,label+' distance')
        assert(Math.abs(pose.yaw)<.001,label+' early turn')
      }
    }
    const turn=async offset=>{
      const d=await go(at+offset)
      assert(d<at+offset+.8)
      assert(await p.locator('.distance').isVisible())
      await checkView(offset)
      await shot('turn'+offset+'-'+roads[i])
      if(offset<=16){
        await resize({width:390,height:844})
        await p.evaluate(()=>probe.frame(probe.last))
        await checkView(offset)
        await shot('vertical'+offset+'-'+roads[i])
        await resize({width:1152,height:648})
        await p.evaluate(()=>probe.frame(probe.last))
      }
    }
    for(const offset of [-34,-26,-19,-14])await turn(offset)
    await go(at-9)
    assert.equal(await p.evaluate(()=>probe.race.lane),i-1)
    await checkView(-9)
    await shot('gate-'+roads[i])
    await resize({width:390,height:844})
    await go(at-7)
    await checkView(-7)
    await shot('phone-gate-'+roads[i])
    // The preview may change the next section's obstacles, but the
    // surroundings of the junction stay the same until the turn is taken.
    const approach=await p.evaluate(()=>({d:probe.race.d,routes:probe.race.routes}))
    for(const lane of [-1,0,1]){
      const preview=junction({...approach,lane})
      assert.equal(preview.road,roads[lane+1])
      assert.equal(preview.district,null)
      assert.equal(preview.indoor,false)
    }
    if(i===0){
      // A late second choice cancels the preview, with no double reward.
      const change=async key=>{
        await p.keyboard.press(key)
        await p.keyboard.press(key)
      }
      await change('ArrowRight')
      await p.evaluate(()=>probe.frame(probe.last+60))
      assert.deepEqual(await p.evaluate(()=>[probe.race.lane,probe.race.previewRoad]),[1,'sewer'])
      assert.deepEqual(await p.evaluate(()=>probe.race.routes),[])
      await change('ArrowLeft')
      await p.evaluate(()=>probe.frame(probe.last+60))
      assert.deepEqual(await p.evaluate(()=>[probe.race.lane,probe.race.previewRoad]),[-1,'mall'])
      assert.deepEqual(await p.evaluate(()=>probe.race.routes),[])
    }
    await resize({width:1152,height:648})
    await go(at-2.5)
    await checkView(-2.5)
    await shot('entrance-'+roads[i])
    await turn(2)
    await go(at+5)
    await shot('landing-'+roads[i])
    await turn(7)
    if(roads[i]==='sewer'){
      await click('#hold')
      assert.equal(await p.evaluate(()=>probe.mode),'paused')
      const state=()=>p.evaluate(()=>[probe.race.d,probe.race.time,probe.race.x,probe.race.routes])
      const frozen=await state()
      await p.evaluate(()=>probe.frame(probe.last+80))
      assert.deepEqual(await state(),frozen)
      await click('#action')
      assert.equal(await p.evaluate(()=>probe.mode),'run')
      assert.deepEqual(await state(),frozen)
      await shot('descent')
    }
    for(const offset of [11,16,22])await turn(offset)
    await go(at+47)
    await shot('route-'+roads[i])
    await resize({width:390,height:844})
    await go(at+50)
    await shot('phone-'+roads[i])
    await resize({width:1152,height:648})
    await go(at+106)
    await shot('deep-'+roads[i])
  }
  await go(1761)
  await shot('tunnel-exit')
  await go(2099)
  assert.deepEqual(await p.evaluate(()=>[probe.race.score,probe.race.clockCount,probe.race.defeated]),[416,9,2])
  await click('#hold')
  await click('#home')
  await click('#training')
  await shot('route-training')
  for(const key of roads)for(const id of [1,2,3]){
    await click('#roadPick [data-road="'+key+'"]')
    await click('[data-stage="'+id+'"]')
    await p.evaluate(()=>probe.frame(probe.last+60))
    assert.equal(await p.evaluate(()=>probe.race.routes.at(-1)),key)
    await click('#hold')
    await click('#alternate')
    assert.equal(await p.evaluate(()=>probe.race.routes.at(-1)),key)
    await click('#hold')
    await click('#home')
    await click('#training')
  }
  assert.deepEqual(errors,[])
  console.log('Three turns, phone and wide views, tunnel slope pause and resume, both duels and selected practice retries passed.')
}finally{await browser.close()}
