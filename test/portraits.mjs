import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tempDir} from './workspace.mjs'

// Shoot the real game models under the street rig. No changes to the playable camera.
const prefix=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||join(tempDir(),'fr-')
const movie=process.argv.includes('--movie')
const group=process.argv.includes('--group')
const width=group?1600:movie?1280:880,height=group?900:720
const code=await build({bundle:true,format:'iife',write:false,stdin:{
  resolveDir:process.cwd()+'/src',
  contents:`
import * as T from 'three'
import {makeRunner} from './actors.js'
import {makeObstacle,animateObstacle} from './obstacles.js'
import {buildStreet,radial} from './street.js'
import {lighting} from './lighting.js'
import {optics} from './optics.js'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),powerPreference:'high-performance'})
renderer.setSize(innerWidth,innerHeight)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,innerWidth/innerHeight,.095,126)
const light=lighting(renderer,scene,false,radial)
const lens=optics(renderer,scene,camera,false)
lens.size(innerWidth,innerHeight)
const scroll=buildStreet(scene)
const hero=makeRunner(), cast={hero:hero.root,blue:makeObstacle('blue'),yellow:makeObstacle('yellow')}
for(const root of Object.values(cast)){scene.add(root);light.prepare(root)}
const {sin,cos,PI}=Math
window.checkRig=()=>{
  const sizes={},faces=new Set(),poses=new Set()
  for(const [name,root] of Object.entries(cast)){
    let n=0
    root.traverse(obj=>{
      if(!obj.geometry)return
      const {attributes:a,morphAttributes:m,index}=obj.geometry
      n+=a.position.count
      for(const field of [...Object.values(a),...Object.values(m).flat()]){
        if(field.count!==a.position.count || !field.array.every(Number.isFinite))throw Error(name+' has an invalid vertex attribute')
      }
      if(index && index.array.some(i=>i>=a.position.count))throw Error(name+' has an invalid triangle')
      if(a.skinWeight){
        const w=a.skinWeight.array
        for(let i=0;i<w.length;i+=4){
          const sum=w[i]+w[i+1]+w[i+2]+w[i+3]
          if(Math.abs(sum-1)>1.e-5 || Math.min(w[i],w[i+1],w[i+2],w[i+3])<-.00001)throw Error(name+' has invalid bone weights')
        }
      }
      if(m.normal)faces.add(obj)
    })
    sizes[name]=n
  }
  const hair=cast.hero.getObjectByName('Chestnut curls')
  if(!hair || !faces.size)throw Error('Missing face or hair rig')
  const reaction=[]
  for(let i=0;i<=60;i++){
    const u=i/60
    hero.pose({mode:'intro',time:(u-1)*1.65,intro:u})
    const pose=[...faces].flatMap(o=>o.morphTargetInfluences).concat(hair.morphTargetInfluences)
    if(!pose.every(Number.isFinite))throw Error('Invalid expression')
    poses.add(pose.join(','))
    for(const rider of [cast.yellow,cast.blue]){
      rider.position.z=-14+14*u
      animateObstacle(rider,u,4*u)
      rider.updateMatrixWorld(true)
      if(!rider.userData.rig.head.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid rider transform')
    }
    reaction.push(cast.yellow.userData.rig.jaw.position.y)
  }
  if(Math.max(...reaction)-Math.min(...reaction)<.05 || poses.size<50)throw Error('Frozen expression')
  const full=hair.geometry.drawRange.count
  hero.pose({mode:'run',time:1,step:10})
  if(hair.geometry.drawRange.count>=full)throw Error('Missing hair detail reduction')
  return {vertices:sizes,poses:poses.size,hairTriangles:[full/3,hair.geometry.drawRange.count/3]}
}
window.groupPortrait=()=>{
  const t=.65
  hero.root.rotation.y=Math.PI+.008
  hero.root.position.z=.42
  hero.pose({time:t,mode:'intro',intro:.497,stop:1,turn:1})
  for(const s of [-1,1]){
    const rider=s<0?cast.yellow:cast.blue
    rider.position.set(s*1.14,-.217,-.61)
    rider.rotation.y=-s*.479
    animateObstacle(rider,t,6.14)
  }
  camera.position.set(0,1.94,3.98)
  camera.lookAt(0,1.64,.33)
  camera.updateProjectionMatrix()
  scroll(0,t,innerHeight,camera.fov)
  light.update(0,t,hero)
  lens.draw(0,5.55,1.)
}
window.shoot=(name,t,p)=>{
  const model=cast[name], boy=name==='hero', sign=name==='blue'?-1:1
  for(const root of Object.values(cast))root.visible=root===model
  const d=boy?0:(name==='blue'?185:16)+t*5.7
  if(boy){
    model.rotation.y=PI+.32-p*.63
    hero.pose({time:t,mode:'intro',intro:.62*T.MathUtils.smoothstep(p,-.04,1.08),stop:1,turn:1})
  }else{
    model.position.z=-10.4+10.4*T.MathUtils.smoothstep(p,-.19,.86)
    model.rotation.y=sign*(.55-.61*p)
    animateObstacle(model,t,t*5.7)
  }
  const pull= .5-.5*cos(PI*p)
  camera.position.set(boy?0:sign*(-.2+.22*pull),boy?1.635:2.42,model.position.z+(boy?3.72:5.88)-pull*(boy?.53:2.8))
  camera.lookAt(0,boy?1.54:1.73+.37*pull,model.position.z+.3)
  camera.updateProjectionMatrix()
  scroll(d,t,innerHeight,camera.fov)
  light.update(d,t,hero)
  lens.draw(0,camera.position.z-model.position.z+1.4,1)
}
`}})
const script=code.outputFiles[0].text.replace('assets/skyline.webp','data:image/webp;base64,'+readFileSync('assets/skyline.webp').toString('base64'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width,height}})
  const cdp=await page.context().newCDPSession(page),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto('data:text/html,'+encodeURIComponent('<!doctype html><body style="margin:0;overflow:hidden"><canvas></canvas></body>'))
  await page.addScriptTag({content:script})
  await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
  await page.waitForTimeout(170)
  assert.deepEqual(errors,[])
  if(process.argv.includes('--check'))console.log(await page.evaluate(()=>checkRig()))
  if(group){
    await page.evaluate(()=>groupPortrait())
    await page.screenshot({path:prefix+'characters.png'})
    assert.deepEqual(errors,[])
  }
  let frame=0
  if(movie)mkdirSync(prefix,{recursive:true})
  const frames=movie?144:1
  for(const name of group?[]:['hero','yellow','blue']){
    for(let i=0;i<frames;i++){
      const p=movie?i/(frames-1):name==='hero'?.3:.78
      await page.evaluate(({name,p})=>shoot(name,.08+p*2.39,p),{name,p})
      assert.deepEqual(errors,[])
      const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:movie})
      const file=movie?join(prefix,'frame_'+String(frame++).padStart(4,'0')+'.png'):prefix+name+'.png'
      const png=Buffer.from(data,'base64')
      assert.equal(png.readUInt32BE(16),width)
      assert.equal(png.readUInt32BE(20),height)
      writeFileSync(file,png)
    }
    console.log(name)
  }
}finally{await browser.close()}
