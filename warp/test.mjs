import {previewURL} from '../test/workspace.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const root=process.env.SHOTS
if(root)mkdirSync(root,{recursive:true})
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const mobile=process.argv.includes('--mobile'),calm=process.argv.includes('--calm')
  const name=mobile?'m':calm?'c':'d'
  const p=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1152,height:648},
    reducedMotion:calm?'reduce':'no-preference'})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await p.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await p.goto(previewURL('warp'))
  await p.evaluate(()=>document.fonts.ready)
  const shot=async label=>{if(root)await p.screenshot({path:root+'/'+name+label+'.jpg',quality:92})}
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  const mode=()=>p.evaluate(()=>probe.mode)
  const d=()=>p.evaluate(()=>probe.race.d)
  const key=async code=>{
    if(!mobile)return p.keyboard.press(code)
    const x=code==='ArrowLeft'?95:code==='ArrowRight'?-95:0
    await p.mouse.move(190,440)
    await p.mouse.down()
    if(x)await p.mouse.move(190-x,440)
    await p.mouse.up()
  }
  await shot('menu')
  assert.deepEqual(errors,[])
  assert.equal(await mode(),'menu')
  await click('go')
  const run=async at=>p.evaluate(at=>{
    const r=probe.race
    for(let i=0;i<512&&!r.done&&r.d<at-1e-5;i++)probe.advance(Math.min(.075,(at-r.d)/10))
    return [r.d,r.lane,r.bumps,r.keys,r.jumps]
  },at)
  const left='ArrowLeft',right='ArrowRight',jump='Space'
  const seq=[[10],[27],[37],[39,jump],[48],[56,left],[68],[78,jump],[88],[97,right],[109],[119],[123],[129],[146],[159,calm?right:left],[168],[177],[182],[190,jump],[198],[215],[222],[231,left],[240],[249,right],[256,jump],[265],[272,left],[282],[290,left],[295,jump],[303],[311],[318,right],[325],[342],[360]]
  for(const [at,move] of seq){
    const values=await run(at)
    if(at===123){
      await keyPause()
      await p.evaluate(()=>probe.advance(.06))
      assert(Math.abs(await d()-at)<.001)
      await click('go')
    }
    if(at===37)assert.equal(await p.locator('#signal').textContent(),'↑  Прыгай!')
    if(!move)await shot(at)
    if(move)await key(move)
    assert.deepEqual(errors,[])
    if(at===360){
      console.log(name,values)
      assert.deepEqual(values.slice(1),[0,0,3,4])
    }
  }
  async function keyPause(){await click('pause');assert.equal(await mode(),'paused')}
  await p.evaluate(()=>{for(let i=0;i<40;i++)probe.advance(.075)})
  assert.equal(await mode(),'end')
  await shot('end')
  await click('go')
  assert.deepEqual((await run(1)).slice(1),[0,0,0,0])
  assert.equal((await run(46))[1],1,'The first shock must push an idle player one lane right.')
  await run(364)
  assert.equal(await mode(),'end')
  assert((await p.evaluate(()=>probe.race.keys))<3)
  await click('go')
  await keyPause()
  await click('restart')
  assert.equal(await d(),0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
