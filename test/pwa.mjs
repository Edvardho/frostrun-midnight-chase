// Test only the shipped archive. No fallback to the checkout or a dev server.
import {tempDir} from './workspace.mjs'
import {chromium,devices} from 'playwright'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {extname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

const {chaseVersion}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const zip=fileURLToPath(new URL('../dist/FrostRun-'+chaseVersion+'-Web.zip',import.meta.url))
const dir=join(tempDir(),'web')
execFileSync('unzip',['-q',zip,'-d',dir])
const mime={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json',
  '.png':'image/png','.js':'text/javascript','.svg':'image/svg+xml'}
const files=new Map()
for(const name of readdirSync(dir,{recursive:true,withFileTypes:true})){
  if(name.isFile()){
    const file=join(name.parentPath,name.name)
    files.set('/game'+file.slice(dir.length),file)
  }
}
files.set('/game/',files.get('/game/index.html'))
const server=createServer((req,res)=>{
  const file=files.get(req.url.split('?')[0])
  if(!file)return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
  res.end(readFileSync(file))
})
await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
const origin='http://127.0.0.1:'+server.address().port,base=origin+'/game/'
let context
try{
  context=await chromium.launchPersistentContext(join(tempDir(),'chrome'),{
    ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),...devices['Pixel 7'],reducedMotion:'reduce',
    args:['--enable-gpu','--enable-unsafe-swiftshader']
  })
  const issues=[]
  const external=url=>/^https?:/.test(url)&&new URL(url).origin!==origin
  context.on('request',req=>{if(external(req.url()))issues.push(req.url())})
  context.on('weberror',e=>issues.push(e.error().message))
  await context.route(url=>external(url.href),route=>route.abort())
  const page=context.pages()[0]||await context.newPage()
  assert((await page.goto(base)).ok())
  assert.equal(await page.evaluate(()=>typeof window.probe),'undefined')
  const snap=async label=>{
    if(process.env.PWA_SHOTS)await page.screenshot({path:join(process.env.PWA_SHOTS,label+'.png'),animations:'disabled',scale:'css'})
  }
  async function checkMenu(lang){
    assert.equal(await page.getAttribute('html','lang'),lang)
    assert.equal(await page.textContent('#start'),lang==='en'?'Play':'Играть')
    assert.equal(await page.textContent('#language'),lang==='en'?'RU':'EN')
    for(const id of ['start','myTown','calm','language']){
      const box=await page.locator('#'+id).boundingBox()
      const {width,height}=page.viewportSize()
      assert(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,
        JSON.stringify({id,box,width,height,lang}))
    }
  }
  await checkMenu('en')
  await snap('menu')
  await page.tap('#how')
  assert.equal(await page.getAttribute('#game','data-mode'),'guide')
  await snap('guide')
  await page.tap('#closeHelp')
  const manifestURL=await page.locator('link[rel="manifest"]').evaluate(link=>link.href)
  assert.equal(manifestURL,base+'manifest.webmanifest')
  const manifest=await page.evaluate(async url=>(await fetch(url)).json(),manifestURL)
  assert(manifest.name||manifest.short_name)
  assert(['standalone','fullscreen','minimal-ui'].includes(manifest.display))
  const start=new URL(manifest.start_url,manifestURL).href
  assert(start===base||start===base+'index.html')
  assert.equal(new URL(manifest.scope||'./',manifestURL).href,base)
  for(const size of [192,512]){
    const icon=manifest.icons.find(icon=>icon.sizes.split(/\s+/).includes(size+'x'+size))
    assert(icon,'Missing icon '+size)
    const url=new URL(icon.src,manifestURL).href
    assert(url.startsWith(base))
    assert.deepEqual(await page.evaluate(async src=>{
      const image=new Image()
      image.src=src
      await image.decode()
      return [image.naturalWidth,image.naturalHeight]
    },url),[size,size])
  }
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  assert.deepEqual(await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    return [reg.scope,reg.active.scriptURL]
  }),[base,base+'sw.js'])
  const cdp=await context.newCDPSession(page)
  try{
    const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors')
    assert.deepEqual(installabilityErrors,[])
  }catch(error){
    if(!/wasn't found|method not found/i.test(error.message))throw error
    console.log('Chrome lacks Page.getInstallabilityErrors')
  }

  // Start cold in a fresh tab. Closing the server also catches accidental
  // network fallbacks on browsers where offline emulation misses workers.
  await context.setOffline(true)
  server.close()
  server.closeAllConnections()
  const mobileSize=page.viewportSize()
  for(const lang of ['en','ru']){
    for(const [width,height] of [[320,568],[480,320],[568,320],[844,390],[390,844],[1280,720]]){
      await page.setViewportSize({width,height})
      await checkMenu(lang)
      await snap(lang+'-'+width)
    }
    await page.setViewportSize(mobileSize)
    const target=lang==='en'?base+'ru.html':base
    await Promise.all([page.waitForURL(target),page.tap('#language')])
  }
  await checkMenu('en')
  for(const url of [start,base+'?track=000042']){
    const game=await context.newPage()
    const response=await game.goto(url)
    assert(response.ok()&&response.fromServiceWorker(),url)
    assert.deepEqual(await game.evaluate(()=>[navigator.onLine,typeof window.probe]),[false,'undefined'])
    const preset=url!==start
    if(preset)assert.equal(await game.inputValue('#trackInput'),'000042')
    await game.tap(preset?'#action':'#start')
    await game.waitForFunction(()=>Number(document.querySelector('#metres').textContent)>0)
    await game.tap('#hold')
    assert.equal(await game.getAttribute('#game','data-mode'),'paused')
    if(preset)assert.equal(await game.textContent('#trackCode'),'000042')
    await game.close()
  }
  assert.deepEqual(issues,[])
  console.log('Web ZIP',chaseVersion,'passed mobile installability, offline launch and track 000042 under /game/.')
}finally{
  if(server.listening)server.close()
  await context?.close()
}
