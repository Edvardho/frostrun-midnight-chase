import assert from 'node:assert/strict'
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'

const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
const game=new URL('../index.html',import.meta.url).href
const probeURL=previewURL('classic')
const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const version=pkg.version+'-'+String(pkg.buildNumber).padStart(3,'0')
const context=await browser.newContext({offline:true,viewport:{width:720,height:460},reducedMotion:'reduce'})
const errors=[]
async function open(url){
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    // Replay the real handlers with deterministic frame timestamps.
    let callback
    window.requestAnimationFrame=f=>{callback=f;return 1}
    window.go=(d,frameCount=360)=>{
      const m=document.getElementById('metres')
      let i=0
      while(i++<frameCount&&(+m.textContent<d||d===-1)){
        window.timer=(window.timer||performance.now())+40
        callback(window.timer)
      }
      return [+m.textContent,+document.getElementById('score').textContent,
        3-document.querySelectorAll('.hearts .lost').length,document.getElementById('game').dataset.mode]
    }
  })
  await page.goto(url)
  return page
}
const click=(p,id)=>p.evaluate(id=>document.getElementById(id).click(),id)
const advance=(p,d,n)=>p.evaluate(([d,n])=>go(d,n),[d,n])
const read=(p,id)=>p.locator('#'+id).textContent()
const key=(p,k)=>p.keyboard.press(k)
try{
  const a=await open(game),b=await open(game)
  assert.equal(await a.evaluate(()=>window.probe),undefined)
  assert.equal(await a.locator('meta[name=build]').getAttribute('content'),version)
  await click(a,'start')
  await advance(a,14)
  await key(a,'ArrowLeft')
  assert.deepEqual((await advance(a,29)).slice(1),[8,3,'run'])
  await key(a,'ArrowRight')
  await advance(a,35)
  assert.match(await read(a,'cue'),/короб/)
  await advance(a,39)
  assert.doesNotMatch(await read(a,'cue'),/барьер/)
  await key(a,'ArrowRight')
  await advance(a,40)
  assert.match(await read(a,'cue'),/барьер/)
  await key(a,'ArrowUp')
  assert.equal((await advance(a,50))[2],3)
  await key(a,'p')
  const record=await a.evaluate(()=>localStorage.getItem('frostrun.best'))
  await click(b,'start')
  await advance(b,4)
  await key(b,'p')
  await a.reload()
  assert.equal(await read(a,'best'),record)
  assert(+record>=8)
  // Simulate overlapping updates and a delayed write from an older client.
  await Promise.all([a.evaluate(()=>localStorage.setItem('frostrun.best','44')),
                     b.evaluate(()=>localStorage.setItem('frostrun.best','25'))])
  await b.evaluate(()=>localStorage.setItem('frostrun.best','2'))
  await a.waitForFunction(()=>localStorage.getItem('frostrun.best')==='44',null,{polling:50,timeout:4000})
  assert.equal(await read(a,'best'),'44')
  await a.close();await b.close()
  console.log('FR-02/03: centre warning, right jump and stale-tab high score passed')

  const p=await open(probeURL)
  await click(p,'tracks')
  for(const v of ['1234567','-2','3.14','1e3','й','']){
    await p.locator('#trackInput').fill(v)
    await key(p,'Enter')
    assert(await p.locator('#trackError').isVisible())
  }
  await p.locator('#trackInput').fill('42')
  await key(p,'Enter')
  const layout=()=>p.evaluate(()=>JSON.stringify([probe.race.seed,probe.race.hazards.map(({at,lane,kind})=>[at,lane,kind]),
    probe.race.stars.map(({at,lane,y})=>[at,lane,y]),probe.race.pickups.map(({at,lane,kind})=>[at,lane,kind])]))
  const first=await layout()
  assert.equal(JSON.parse(first)[0],42)
  await advance(p,15)
  await click(p,'hold')
  assert.equal(await read(p,'trackCode'),'000042')
  assert((await read(p,'buildInfo')).includes(version))
  await click(p,'alternate')
  assert.equal(await layout(),first)
  assert.deepEqual(await advance(p,0),[0,0,3,'run'])
  assert.equal((await advance(p,-1,290))[3],'lost')
  assert.equal(await read(p,'trackCode'),'000042')
  await click(p,'action')
  assert.equal(await layout(),first)
  await advance(p,-1,290)
  await click(p,'alternate')
  assert.notEqual(await layout(),first)
  await click(p,'hold')
  const other=await read(p,'trackCode')
  await p.reload()
  await click(p,'tracks')
  assert((await read(p,'recent')).includes(other))
  await click(p,'recent')
  assert.equal(await p.evaluate(()=>probe.race.seed),Number(other))
  await p.goto(probeURL+'?track=000042')
  await click(p,'action')
  assert.equal(await layout(),first)
  console.log('Seed, validation, replay, new course, recent course and direct entry passed')
  await p.close()
  assert.deepEqual(errors,[])
}finally{await browser.close()}
