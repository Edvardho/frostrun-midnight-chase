import './workspace.mjs'
import {chromium} from 'playwright'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {Chase} from '../src/chase.js'

// Run the standalone file with a fixed local date. Only steer with key events
// and real touchscreen taps. Read distance from the HUD, without window.probe.
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1160,height:660},hasTouch:true,
    isMobile:true,timezoneId:'Europe/Moscow',reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.clock.setFixedTime(new Date('2026-12-27T12:00:00Z'))
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>{window.drawFrame=f;return 1}})
  async function load(){
    await p.goto(new URL('../chase.html',import.meta.url).href)
    await p.evaluate(()=>document.fonts.ready)
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
    assert(await p.evaluate(()=>typeof window.probe==='undefined'))
  }
  async function shot(id){
    if(process.env.CHASE_SHOTS)await p.screenshot({path:join(process.env.CHASE_SHOTS,id+'.png')})
  }
  const visible=id=>p.locator('#'+id).isVisible()
  const read=id=>p.locator('#'+id).textContent()
  const profile=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('frostrun.chase.awards')))
  async function fit(...names){
    return p.evaluate(names=>names.map(name=>{
      const node=document.getElementById(name),b=node.getBoundingClientRect()
      const cx=b.x+b.width/2,cy=b.y+b.height/2
      if(b.x<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5||
        b.width<24||b.height<24||!node.contains(document.elementFromPoint(cx,cy)))
        throw Error(name+' obscured at '+innerWidth+' '+innerHeight+' '+JSON.stringify(b))
      return [cx,cy]
    }),names)
  }
  const tap=async name=>p.touchscreen.tap(...(await fit(name))[0])
  const size=async(width,height)=>p.setViewportSize({width,height})
  const ref=new Chase(()=>{},957273)
  const plan=ref.path.map(o=>({...o,jumpAt:o.at-.45*ref.speedAt(o.at)}))
  async function run(type){
    await p.evaluate(({plan,type})=>{
      const el=id=>document.getElementById(id)
      let now=performance.now(),lane=0,i=0,jumped=false
      const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
      if(type==='miss')plan.find(x=>x.at===855).lane=1
      if(type==='save'){
        for(const [at,lane] of [[1828,0],[1850,-1],[1872,-1]])plan.find(x=>x.at===at).lane=lane
      }
      window.follow=target=>{
        for(let n=0;n<3800;n++){
          const d=+el('metres').textContent,mode=el('game').dataset.mode
          if(d>=target||mode==='lost'||mode==='won')return [mode,d,+el('score').textContent]
          const next=plan[i]
          if(next){
            const gap=next.at-d
            const late=type==='risk'&&Math.abs(next.lane-lane)===1&&((d>600&&d<714)||(d>1804&&d<1983))
            if(gap<=(late?(d>1804?6:5):10)&&next.lane!==lane){
              const move=Math.sign(next.lane-lane)
              press((move>0)!==(d>899&&d<1067)?'ArrowRight':'ArrowLeft')
              lane+=move
            }
            if(next.jump&&!jumped&&d+.40>=next.jumpAt){press('ArrowUp');jumped=true}
            if(gap<=0){i++;jumped=false}
          }
          window.drawFrame(now+=type==='risk'&&d>1800?36:56)
        }
        throw Error('Run timeout')
      }
    },{plan,type})
  }
  const follow=d=>p.evaluate(d=>follow(d),d)
  await load()
  await tap('awards')
  assert(await visible('book'))
  await tap('bookClose')
  await tap('daily')
  await run('miss')
  assert.deepEqual(await follow(2101),['won',2100,412])
  assert.match(await read('mission'),/860 м/)
  assert.match(await read('mission'),/Переворот/)
  const first=await profile()
  for(const [w,h] of [[320,568],[568,320],[390,844],[844,390],[1160,660],[1366,768]]){
    await size(w,h)
    await p.evaluate(()=>{let now=performance.now();for(let i=0;i<5;i++)drawFrame(now+=66)})
    await p.waitForTimeout(100)
    await shot('won'+w)
    await fit('action','alternate','home','wonBadges','copyTrack','cityClaim')
    assert(await p.evaluate(()=>{
      const pos=q=>document.querySelector(q).getBoundingClientRect()
      const a=pos('#speaker'),b=pos('.points')
      return a.left>b.right||a.bottom<=b.top
    }),'Record covered at '+w+'×'+h)
  }
  await tap('wonBadges')
  assert.equal(await p.locator('#cabinet .earned').count(),3)
  await shot('book')
  await tap('bookClose')
  await tap('action')
  assert.match(await read('toast'),/9 часов/)
  await run('risk')
  await follow(838)
  assert.match(await read('toast'),/860 м/)
  assert(await visible('toast'))
  await shot('reminder')
  assert.deepEqual(await follow(2101),['won',2100,416])
  const second=await profile()
  assert(second.best>first.best&&second.best>6960)
  assert.equal(second.mask,63)
  await shot('perfect')
  assert.match(await read('mission'),/Побей рекорд/)
  await tap('action')
  await run('save')
  await follow(1876)
  assert.match(await read('toast'),/Запасной/)
  assert.match(await read('ammo'),/×1/)
  await shot('reserve')
  await tap('hold')
  await tap('action')
  await follow(1882)
  await shot('goldshot')
  assert.equal((await follow(2101))[0],'won')
  assert.deepEqual(await profile(),second)
  await load()
  await size(390,844)
  assert.deepEqual(await profile(),second)
  await shot('homeAwards')
  await tap('awards')
  assert.equal(await p.locator('#cabinet .earned').count(),6)
  await shot('bookMobile')
  await tap('bookClose')
  await tap('how')
  await shot('helpMobile')
  await tap('closeHelp')
  await tap('start')
  await run('idle')
  await p.evaluate(()=>{let now=performance.now();for(let j=0;j<230;j++)drawFrame(now+=75)})
  await shot('lostMobile')
  assert.match(await read('action'),/76 м/)
  await tap('cityClaim')
  assert.match(await read('townAction'),/Продолжить/)
  await tap('townAction')
  assert.equal(await read('metres'),'76')
  assert.deepEqual(errors,[])
  console.log('Offline campaign replay: missed clock, 860 m reminder, score, 6 awards, reserve, pause, reload, restart',first,second)
}finally{await browser.close()}
