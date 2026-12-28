import {driveCourse} from './play-course.mjs'
// Repeat the same run and the same camera at foreground scenery and LOD joins.
// node test/detail-browser.mjs [frame directory] [--en]
import {previewURL} from './workspace.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const english=process.argv.includes('--en')
const out=process.argv.slice(2).find(arg=>arg!=='--en')
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
  const issues=[],records=[]
  p.on('pageerror',err=>issues.push(err.message))
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(previewURL(english?'english':'chase')+'?track=000042')
  await p.evaluate(()=>document.fonts.ready)
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'})
  await p.evaluate(driveCourse)
  for(const at of [12,35,75,139,220,276,289,331,807,842,962,1471,1485,1488,1489,1490,1491,1492,1494,1497,1501,1514,1559,1682,1865,2099]){
    const state=await p.evaluate(at=>goTo(at),at)
    assert.deepEqual(issues,[])
    assert(state.lives===3&&state.mode==='run'&&!state.gl&&state.d>=at&&state.d-at<.61,JSON.stringify(state))
    records.push(state)
    if(!out)continue
    if(process.env.DETAIL_FAST&&!([12,75,1488,1490,1492,1494,1514].includes(at)))continue
    await p.screenshot({path:join(out,at+'.png')})
  }
  assert.deepEqual(await p.evaluate(()=>probe.race.routes),['mall','fair','sewer'])
  const last=records.at(-1)
  assert.equal(last.score,416)
  if(english){
    const end=await p.evaluate(()=>{
      // One frame for the final metre and 66 frames for the 5.25 s celebration.
      for(let i=0;i<67&&probe.mode!=='won';i++)probe.frame(probe.last+80)
      const r=probe.race
      return [document.documentElement.lang,probe.mode,r.d,r.lives,r.defeated,r.hits]
    })
    assert.deepEqual(end,['en','won',2100,3,2,8])
    assert.equal(await p.textContent('#trackCode'),'000042')
    if(out)await p.screenshot({path:join(out,'win.png')})
    console.log('English game finished',end)
  }
  assert.deepEqual(issues,[])
  if(out)writeFileSync(join(out,'stats.json'),JSON.stringify(records,null,2))
  console.log('Checked',records.length,'street views. Peak triangles',Math.max(...records.map(r=>r.triangles)),'draws',Math.max(...records.map(r=>r.calls)))
}finally{await browser.close()}
