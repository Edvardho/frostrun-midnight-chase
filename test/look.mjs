import {chromium} from 'playwright'
import {join} from 'node:path'
import {tempDir,previewURL} from './workspace.mjs'
const prefix=process.env.FROST_SHOTS||join(tempDir(),'fr')
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('console',m=>{if(m.type()!=='warning'||!m.text().includes('ReadPixels'))console.log(m.type(),m.text().slice(-700))})
page.on('pageerror',m=>console.log('ERROR',m))
await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
await page.goto(previewURL('classic'))
await page.evaluate(()=>document.fonts.ready)
await page.evaluate(()=>document.querySelector('h1 img').decode())
const screen=async(name)=>{await page.screenshot({path:prefix+'-'+name+'.png',timeout:5000,animations:'disabled'})}
const resize=async(width,height)=>{await page.setViewportSize({width,height});await page.waitForTimeout(140)}
const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
async function go(distance,x=0,mode='run',dt=0){
  console.log(await page.evaluate(({distance,x,dt,mode})=>{
    const race=probe.race
    race.d=distance;race.time=distance/11;race.step=distance*1.41;race.x=x*2.65;race.lane=x
    probe.frame(probe.last+16)
    if(mode==='finish')for(let i=0;i<dt;i++)probe.frame(probe.last+80)
    return [probe.mode,probe.info.render.calls,probe.info.render.triangles]
  },{distance,x,dt,mode}))
}
if(!process.argv.includes('scene')){
  await screen('menu')
  await resize(390,844);await screen('mobile')
  await resize(1280,920);await screen('menu43')
  await resize(1366,768)
}
await click('start')
await screen('start')
const advance=steps=>page.evaluate(n=>{for(let i=0;i<n;i++)probe.frame(probe.last+55)},steps)
await advance(9);await screen('wave')
await resize(390,844);await screen('wave-mobile')
await resize(1366,768)
await advance(12);await screen('spin')
await advance(10)
await go(16);await screen('near')
await go(38,-1);await screen('barrier')
await go(101,1);await screen('robot')
await resize(390,844);await screen('mini')
await go(14);await screen('mobirun')
await go(81,1);await screen('boxes')
await resize(1366,768)
await go(465);await screen('night')
await go(590);await screen('finish')
await go(600,0,'finish',18);await screen('win')
await page.evaluate(()=>{for(let i=0;i<24;i++)probe.frame(probe.last+80)})
await screen('present')
await resize(390,844)
await screen('present-mobile')
await browser.close()
