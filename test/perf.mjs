import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome', args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,...(process.argv.includes('--retina')?{viewport:{width:1440,height:900},deviceScaleFactor:2}:{viewport:{width:1366,height:768}})})
  page.on('pageerror',m=>console.log('ERROR',m))
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))})
  const file=process.argv.slice(2).find(arg=>arg.endsWith('.html'))
  await page.goto(file?pathToFileURL(file).href:previewURL('classic'))
  const data=await page.evaluate(async ()=>{
    const c=document.querySelector('#view')
    const start=performance.now()
    document.querySelector('#start').click()
    const warm=performance.now()-start
    const gl=c.getContext('webgl2')
    const gpu=gl.getExtension('WEBGL_debug_renderer_info')
    let last=0,stamps=[],hit=false
    const f=()=>new Promise(res=>requestAnimationFrame(res))
    const play=performance.now()
    for(let i=0;i<880;i++){
      const now=await f()
      if(last && i>10)stamps.push(now-last)
      last=now
      if(probe.race.d>=14 && probe.race.lane===0 && probe.race.d<24)probe.race.move(-1)
      if(probe.race.d>=41.5 && probe.race.d<44 && !probe.race.y)probe.race.move(0)
      const r=probe.race
      if(r.d>=71 && r.lane<0)r.move(1)
      if(r.d>=82 && r.lane===0)r.move(1)
      if(r.d>=104&&!hit)hit=r.strike()
      if(r.d>=116||now-play>18500)break
    }
    stamps.sort((a,b)=>a-b)
    const p=f=>Math.round(stamps[Math.floor(stamps.length*f)]*10)/10
    return {gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),warm,frames:stamps.length,px:[c.width,c.height],ms:[p(.5),p(.95),p(.99)],fps:Math.round(1000*stamps.length/stamps.reduce((s,n)=>s+n,0)),d:probe.race.d,hits:probe.race.deflections,draws:probe.info.render.calls,tris:probe.info.render.triangles}
  })
  console.log(data)
}finally{await browser.close()}
