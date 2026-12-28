// FROST_NATIVE=1 node test/frost-city.mjs [new screenshot directory]
import {previewURL} from './workspace.mjs'
import {driveCourse} from './play-course.mjs'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
if(dir)mkdirSync(dir)
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  for(const [width,height,lang,calm] of [[390,844,'en',false],[1280,720,'ru',false],[320,568,'ru',true]]){
    const p=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width<600,
      isMobile:width<600,reducedMotion:calm?'reduce':'no-preference'})
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
    await p.goto(previewURL(lang==='en'?'english':'chase')+'?track=000042')
    await p.evaluate(()=>document.fonts.ready)
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
    const shot=async label=>{if(dir)await p.screenshot({path:join(dir,width+'-'+label+'.png')})}
    await p.evaluate(driveCourse)
    const result=await p.evaluate(()=>goTo(2100))
    assert.deepEqual([result.d,result.mode,result.score,result.lives,result.gl],[2100,'finish',416,3,0])
    let previous=0
    for(const ms of [0,850,1250,1800,2270,2730,3460,3980,4730,5210,5290]){
      const state=await p.evaluate(delta=>{
        while(delta>0){
          const step=Math.min(delta,80)
          probe.frame(probe.last+step)
          delta-=step
        }
        const camera=probe.camera
        const at=(x,y,z)=>camera.position.clone().set(x,y,z).project(camera).toArray()
        const gl=document.querySelector('#view').getContext('webgl2')
        return [probe.mode,probe.race.d,probe.race.calm,gl.getError(),at(0,15.23,-14.46),at(0,7.65,-11.57),at(1.015,.974,-.2)]
      },ms-previous)
      previous=ms
      assert.deepEqual(errors,[])
      assert.deepEqual(state.slice(0,4),[ms>5250?'won':'finish',2100,calm,0])
      if(ms===1250){
        assert(Math.abs(state[4][1])<.98&&Math.abs(state[5][1])<.55,JSON.stringify(state))
      }
      if(ms>=3980)assert(state[6].every(v=>Math.abs(v)<1),JSON.stringify(state))
      await shot(ms)
    }
    await p.evaluate(()=>document.querySelector('#action').click())
    assert.deepEqual(await p.evaluate(()=>[probe.mode,probe.race.d,probe.race.seed]),['run',0,42])
    console.log(lang,width,height,calm?'calm':'normal','finish, clock framing, gift, replay passed')
    await p.close()
  }
}finally{await browser.close()}
