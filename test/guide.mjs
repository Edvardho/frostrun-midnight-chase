import assert from 'node:assert/strict'
import './workspace.mjs'
import {chromium} from 'playwright'

const browser=await chromium.launch({
  ...(process.env.FROST_NATIVE?{channel:'chrome'}:{}),
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})

async function guide(touch,sizes){
  const page=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const press=selector=>touch?page.locator(selector).tap():page.locator(selector).click()
  try{
    await page.goto(new URL('../index.html',import.meta.url).href)
    await press('#how')
    await page.evaluate(()=>document.fonts.ready)
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
      const state=await page.evaluate(()=>{
        const g=document.getElementById('guide')
        const fonts=[...g.querySelectorAll('p,span')].map(e=>parseFloat(getComputedStyle(e).fontSize))
        const visible=id=>{
          const el=document.getElementById(id)
          const b=el.getBoundingClientRect()
          return b.width>=44&&b.height>=44&&b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&
            el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
        }
        const rect=g.getBoundingClientRect()
        return {font:Math.min(...fonts),close:visible('closeHelp'),play:visible('action'),
          overflow:g.scrollWidth-g.clientWidth,scroll:g.scrollHeight-g.clientHeight,
          top:rect.top,bottom:rect.bottom,actionTop:document.getElementById('action').getBoundingClientRect().top}
      })
      const label=width+'×'+height
      assert(state.font>=14&&state.close&&state.play,label+' text and targets '+JSON.stringify(state))
      assert(state.overflow<=1&&state.top>0&&state.bottom<state.actionTop,label+' reading area')
      if(width===640||width===844)assert(state.scroll<=1,label+' should fit all rules')
      console.log(label,state.font.toFixed(1)+'px, scroll '+state.scroll+'px')
    }
    // Both runs end with a constrained window where reading requires scrolling.
    if(touch){
      const cdp=await page.context().newCDPSession(page)
      for(const [type,y] of [['touchStart',198],['touchMove',150],['touchMove',105],['touchEnd',null]]){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:160,y}]:[]})
      }
    }else{
      await page.locator('#guide').focus()
      await page.keyboard.press('End')
    }
    await page.waitForFunction(()=>document.getElementById('guide').scrollTop>0,null,{timeout:3500})
    await press('#closeHelp')
    await press('#how')
    assert.equal(await page.locator('#guide').evaluate(g=>g.scrollTop),0,'Rules reopen at the beginning')
    await press('#action')
    assert.equal(await page.locator('#game').getAttribute('data-mode'),'run')
    assert.deepEqual(errors,[])
  }finally{await page.close()}
}

try{
  await guide(true,[[320,480],[320,568],[568,320],[640,320],[844,390],[390,844],[320,320]])
  await guide(false,[[1366,768],[640,400],[480,280]])
}finally{await browser.close()}
