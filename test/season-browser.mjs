import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1152,height:648},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(String(e.stack)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL('chase'))
  const click=async q=>{
    assert.deepEqual(errors,[])
    await p.locator(q).click({timeout:4000})
  }
  async function check(name){
    await p.evaluate(()=>{for(let i=0;i<2;i++)probe.frame(probe.last+65)})
    assert.deepEqual(errors,[])
    if(process.env.CHASE_SHOTS)await p.screenshot({path:join(process.env.CHASE_SHOTS,name+'.png')})
  }
  const size=(width=1152,height=648)=>p.setViewportSize({width,height})
  async function ready(){
    await p.evaluate(()=>document.fonts.ready)
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  }
  await ready()
  await check('menu')
  await click('#myTown')
  await check('village0')
  await size(390,844)
  await check('portrait0')
  await click('#townTabs button:nth-child(2)')
  await check('portrait-collection')
  await click('#townTabs button:nth-child(3)')
  await click('[data-look="3"]')
  await check('portrait-locked')
  await click('#townBack')
  await check('portrait-menu')
  await size()
  const profile=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('frostrun.chase.town')))
  assert.equal(await profile(),null)
  await click('#how')
  await click('#tracks')
  await p.locator('#trackInput').fill('42')
  await click('#action')
  await p.evaluate(()=>{
    let i=0,jumped=false
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    window.follow=(end)=>{
      const r=probe.race
      for(let f=0;r.d<end&&probe.mode==='run'&&f<24000;f++){
        const row=r.path[i]
        if(row){
          const gap=row.at-r.d
          const g=r.secrets.gates.at(-1)
          const hunting=g&&g.at-r.d<=5&&g.at>r.d
          const lane=hunting?g.lane:row.fork?row.fork-2:row.lane
          const flip=r.d>899&&r.d<1067
          if((hunting||gap<=10)&&lane!==r.lane)press((lane>r.lane)!==flip?'ArrowRight':'ArrowLeft')
          if(row.jump&&!jumped&&gap/r.speed<=.44){press('ArrowUp');jumped=true}
          if(gap<=0){i++;jumped=false}
        }
        r.tick(.01)
      }
      probe.frame(probe.last+1)
      return [probe.mode,r.d,r.lives,r.secrets.gates]
    }
  })
  const go=async d=>{
    const a=await p.evaluate(d=>follow(d),d)
    assert.deepEqual(errors,[])
    assert(a[1]>=d&&a[2]===3,JSON.stringify(a))
    return a[3].at(-1)
  }
  await go(186)
  await check('rain')
  for(const [i,d] of [310,860,1520].entries()){
    const gate=await go(d)
    await go(gate.at-14)
    await check('secret-'+i)
    await go(gate.at-5.8)
    await check('entry-'+i)
    await go(gate.at+7)
    assert.equal(await p.evaluate(()=>probe.race.secrets.gates.at(-1).taken),true)
  }
  await go(2100)
  await p.evaluate(()=>{for(let i=0;i<66&&probe.mode==='finish';i++)probe.frame(probe.last+80)})
  assert.equal(await p.evaluate(()=>probe.mode),'won')
  await check('victory')
  const first=await profile()
  assert.equal(first.mask,273)
  assert.equal(first.plays,1)
  assert.match(await p.locator('#cityClaim').textContent(),/Дракончик/)
  await click('#cityClaim')
  await check('village1')
  await click('.openShelf')
  assert.match(await p.locator('#caption').textContent(),/Дракончик/)
  await click('#townAction')
  assert.equal((await profile()).look,1)
  await check('dragon')
  await click('#townBack')
  assert.equal(await p.evaluate(()=>probe.mode),'won')
  assert.equal((await profile()).plays,1)
  await click('#cityClaim')
  assert.equal(await p.locator('#townAction').textContent(),'Ещё раз')
  await click('#townAction')
  assert.deepEqual(await p.evaluate(()=>[probe.race.seed,probe.race.look,probe.mode]),[42,1,'run'])
  assert.equal((await profile()).replays,1)
  await p.reload()
  await ready()
  await click('#myTown')
  await click('#townTabs button:nth-child(3)')
  assert.match(await p.locator('#caption').textContent(),/Дракончик/)
  await click('#townAction')
  assert.equal(await p.evaluate(()=>probe.race.look),1)
  await p.evaluate(()=>localStorage.setItem('frostrun.chase.town',JSON.stringify({mask:4095,plays:10,wins:4,smashes:3,visits:[3,3,3],losses:2})))
  await p.reload()
  await ready()
  await click('#myTown')
  await check('village5')
  for(const [w,h] of [[320,568],[568,320],[390,844],[1152,648]]){
    await size(w,h)
    await check('town-'+w)
    await click('#townTabs button:nth-child(2)')
    await click('[data-toy="11"]')
    await check('duck-'+w)
    await click('#townTabs button:nth-child(3)')
    await click('[data-look="4"]')
    await check('penguin-'+w)
    await click('#townTabs button:first-child')
  }
  await click('#townAction')
  await p.evaluate(()=>{for(let i=0;i<31;i++)probe.frame(probe.last+75)})
  await check('helmet')
  await p.evaluate(()=>{for(let j=0;j<90&&probe.race.d<15&&probe.mode==='run';j++)probe.frame(probe.last+65)})
  await check('boast')
  assert.deepEqual(errors,[])
  console.log('Town, real pickups, win, cosmetic preview, persistence and phone-sized controls passed.')
}finally{await browser.close()}
