import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import './workspace.mjs'
import {chromium} from 'playwright'
import {GRAVITY} from '../src/race.js'

// Inspect the actual scene sent to WebGL without a debug API in the game.
const bundle=await build({bundle:true,format:'iife',write:false,stdin:{
  resolveDir:process.cwd()+'/src',
  contents:`
import * as T from 'three'
import {makeView} from './view.js'
import {Race, track, GOAL} from './race.js'
const view=makeView(document.querySelector('canvas'))
let r,runner,shield,camera
T.Scene.prototype.onBeforeRender=function(renderer,scene,cam){
  if(cam.isPerspectiveCamera){
    runner=this.getObjectByName('Runner')
    shield=this.getObjectByName('Impact shield')
    camera=cam
  }
}
window.start=(distance=590)=>{
  view.reset()
  r=new Race(()=>{},track(1))
  r.d=distance
  r.time=distance/12
  view.draw(r,0,'run')
}
window.run=(distance,move)=>{
  if(move!=null)r.move(move)
  while(r.d<distance&&!r.done)r.tick(1/120)
  view.draw(r,1/30,r.done?'finish':'run')
  const {x,y}=runner.position
  // At the first courier the rig hops without spending a gameplay jump.
  // Verify that arc independently and keep exact alignment everywhere else.
  let expectedY=r.y
  if(distance===23){
    if(r.collision?.reaction!=='yellow'||r.y!==0||r.vy!==0)throw Error('Unexpected courier contact')
    const u=(r.time-r.collision.time-.04)/(.405-.04)
    if(!(u>0&&u<1))throw Error('Missed yellow courier recoil')
    expectedY=.236*4*u*(1-u)
  }
  if(x!==r.x||!(Math.abs(y-expectedY)<1e-8))throw Error('Misalignment at '+r.d+' m')
  if(shield.visible!==(r.immune>0&&r.lives>0))throw Error('Shield state at '+r.d+' m')
  return {x,y,vy:r.vy,active:shield.visible,star:!!r.stars.at(-1).picked}
}
window.dive=()=>r.dive()
window.finish=t=>{
  if(!r.done||r.d!==GOAL)throw Error('Incomplete run')
  view.draw(r,1/30,t<3.1?'finish':'won',t)
  const {x,y,z}=runner.position
  const top=new T.Vector3(x,y+2.25,z).project(camera)
  return {x,y,z,head:top.y}
}
window.resize=()=>view.resize()
`
}})
const code=bundle.outputFiles[0].text.replace('assets/skyline.webp',
  'data:image/webp;base64,'+readFileSync('assets/skyline.webp').toString('base64'))
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:720,height:450}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const shot=async label=>{if(process.env.FROST_SHOTS)await page.screenshot({path:process.env.FROST_SHOTS+'-'+label+'.png'})}
  await page.setContent('<style>body{margin:0}</style><canvas></canvas>')
  await page.addScriptTag({content:code})
  await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
  await page.evaluate(()=>start(20))
  assert.equal((await page.evaluate(()=>run(23))).active,true)
  await shot('immune')
  assert.equal((await page.evaluate(()=>run(35))).active,true)
  assert.equal((await page.evaluate(()=>run(37))).active,false)
  for(const [lane,late] of [[-1],[null],[1],[0],[-1,'jump'],[1,'dive'],[null,'turn']]){
    await page.evaluate(()=>{start();run(591)})
    const star=await page.evaluate(key=>run(597,key),lane)
    assert.equal(star.star,lane===null)
    if(lane===-1&&!late)await shot('last-star')
    if(late==='jump')await page.evaluate(()=>run(599))
    if(late==='turn')await page.evaluate(()=>run(598.5))
    if(late==='dive')await page.evaluate(()=>{run(599.6,0);dive()})
    const end=await page.evaluate(key=>run(600,key),late==='jump'?0:late==='turn'?-1:null)
    if(late==='jump'||late==='dive')assert(end.y>0)
    let prev=end
    for(let i=1;i<=39;i++){
      const state=await page.evaluate(t=>finish(t),i/30)
      const expectedY=Math.max(0,end.y+end.vy*(i/30)-.5*GRAVITY*(i/30)**2)
      assert(Math.abs(state.x-prev.x)<.4&&Math.abs(state.y-expectedY)<1e-6,
        'Discontinuous final pose '+JSON.stringify({lane,late,i,prev,state}))
      assert(state.y>=0&&state.head<1,'Runner outside the frame')
      if(late==='jump'&&[6,13,22,32].includes(i))await shot('jump-'+i)
      prev=state
    }
    assert.equal(prev.x,1.015)
    assert.equal(prev.y,0)
  }
  const after=await page.evaluate(()=>finish(3.2))
  await page.setViewportSize({width:390,height:844})
  const resized=await page.evaluate(()=>{resize();return finish(3.2)})
  for(const prop of ['x','y','z'])assert.equal(resized[prop],after[prop])
  await shot('won')
  assert.deepEqual(errors,[])
  console.log('Final stars, all lanes, airborne finish, resize and shield verified.')
}finally{await browser.close()}
