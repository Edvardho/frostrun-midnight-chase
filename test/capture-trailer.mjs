// FROST_NATIVE=1 node test/capture-trailer.mjs <new-dir> [--draft]
// This capture uses the game itself, including the course, HUD-free camera
// takes and live particle systems. No recorder is included in release builds.
import {tempDir,previewURL} from './workspace.mjs'
import {build} from 'esbuild'
import {localize,plugin} from '../english/index.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {artDirection} from './trailer-titles.mjs'

const dir=process.argv[2]
assert(dir&&!dir.startsWith('--'))
mkdirSync(dir)
const draft=process.argv.includes('--draft')
const fps=draft?30:60,width=draft?800:1920,height=width*9/16
const sections=[
  {label:'The grip',at:880.4,bars:2},
  {label:'Spiral',at:1505.3,bars:2},
  {label:'Return fire',at:1817,bars:1},
  {label:'Final volley',at:1933.5,bars:3},
  {label:'Frost City',at:2083.6,bars:5}
]
const text=f=>readFileSync(f,'utf8')
const url=f=>'data:image/webp;base64,'+readFileSync(f).toString('base64')
// Set a fixed capture resolution. No dynamic scaling or game source edits.
const film={name:'camera',setup(b){
  b.onLoad({filter:/[/\\]src[/\\]view\.js$/},({path})=>{
    const file=text(path).replace('renderer.setPixelRatio(pixelRatio)','renderer.setPixelRatio(pixelRatio=1)')
      .replace('camera.updateProjectionMatrix()\n    scroll(',`if(window.direct)window.direct(camera,scene,r,now)
    camera.updateProjectionMatrix()
    scroll(`)
    assert(file.includes('window.direct'))
    return {contents:localize(file,'view.js'),loader:'js'}
  })
}}
const bundle=await build({bundle:true,format:'iife',target:'es2020',minify:true,write:false,
  plugins:[film,plugin],define:{__CHASE__:'true'},stdin:{resolveDir:resolve('src'),
    contents:localize(text('src/main.js'),'main.js')+'\nwindow.probe={get mode(){return mode},get race(){return race},frame,get last(){return last}};'}})
const pagePath=join(tempDir(),'movie.html')
const template=text(fileURLToPath(previewURL('english')))
const js=bundle.outputFiles[0].text.replace('assets/skyline.webp',()=>url('assets/skyline.webp'))
writeFileSync(pagePath,template.replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'))
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width,height},reducedMotion:'no-preference'})
  const cdp=await p.context().newCDPSession(p)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  await p.addInitScript(()=>{
    window.requestAnimationFrame=()=>1
    let seed=327
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await p.goto(pathToFileURL(pagePath).href+'?track=000042')
  await p.addStyleTag({content:'main>*:not(#view){display:none!important} #view{display:block}'})
  await p.evaluate(artDirection,{art:url('assets/chase.webp'),logo:url('assets/logo-en.webp')})
  await p.evaluate(fps=>{
    document.querySelector('#action').click()
    const r=probe.race
    const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    const emit=r.emit
    let row=0,jumped=false,frame=null
    window.captureFps=fps
    window.cues=[]
    r.emit=(event,o)=>{
      if(frame!==null){
        const name=event==='win'?'midnight':event==='countdown'?'bell':
          event==='fork'?o.road:event==='shield'?event:o?.hitSound||event
        cues.push({name,time:frame/fps,index:r.streak})
      }
      emit(event,o)
    }
    function steer(){
      const next=r.path[row]
      if(!next)return
      const gap=next.at-r.d
      const lane=next.fork?next.fork-2:next.lane
      const inverted=r.d>899&&r.d<1067
      if(gap<=10&&lane!==r.lane)press((lane>r.lane)!==inverted?'ArrowRight':'ArrowLeft')
      if(!jumped&&next.jump&&gap/r.speed<=.44){press('Space');jumped=true}
      if(gap<=0){row++;jumped=false}
    }
    window.advance=number=>{
      frame=number
      window.movieTime=number===null?-1:number/fps
      if(probe.mode==='run')steer()
      if(window.movieTime<18.32)probe.frame(probe.last+1000/fps)
      if(number!==null)window.paint(number/fps)
      return [r.d,r.lives,probe.mode,r.defeated]
    }
    window.seek=at=>{
      frame=null
      if(r.d>=at)throw Error('Overlapping clips at '+at)
      while(r.d<at-8&&probe.mode==='run'){steer();r.tick(.01)}
      while(r.d<at&&probe.mode==='run')advance(null)
      return [probe.mode,r.seed,r.lives,document.querySelector('#view').width]
    }
  },fps)
  let frame=0,bars=0
  for(const section of sections){
    const start=frame,end=Math.round((bars+=section.bars)*fps*240/156)
    assert.deepEqual(await p.evaluate(d=>seek(d),section.at),['run',42,3,width])
    for(;frame<end;frame++){
      const state=await p.evaluate(f=>advance(f),frame)
      assert(state[1]===3&&['run','finish'].includes(state[2]),JSON.stringify(state))
      if(!draft||frame%9===0||frame===start||frame===end-1){
        const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:97,optimizeForSpeed:true})
        writeFileSync(join(dir,'f'+String(frame).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
      }
      if(frame===end-1)console.log(section.label,start,end-1,state)
      assert.deepEqual(errors,[])
    }
  }
  const cues=await p.evaluate(()=>window.cues)
  writeFileSync(join(dir,'score.json'),JSON.stringify({sections,cues,fps,frame},null,2))
  for(const name of ['bossHit','rescued','midnight'])assert(cues.some(c=>c.name===name),'Missing cue '+name)
  assert.deepEqual(await p.evaluate(()=>[probe.mode,probe.race.routes,probe.race.clockCount,probe.race.score,probe.race.defeated]),
    ['finish',['mall','fair','sewer'],9,416,2])
  assert.equal(frame,20*fps)
  console.log(frame+' frames at '+fps+' fps, '+cues.length+' effects')
}finally{await browser.close()}
