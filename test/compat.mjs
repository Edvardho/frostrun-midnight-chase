import assert from 'node:assert/strict'
import './workspace.mjs'
import {chromium} from 'playwright'

// Fault injection happens before the standalone HTML runs. Each test gets a
// fresh context so removing a browser feature never affects another case.
const browser = await chromium.launch({
  ...(process.env.FROST_NATIVE ? {channel:'chrome'} : {}),
  args:['--enable-gpu', '--enable-unsafe-swiftshader']
})
const url = new URL('../index.html', import.meta.url).href

function inject(scenario) {
  switch (scenario) {
    case 'scene':
    case 'prewarm':
      if (scenario === 'scene') window.requestIdleCallback = undefined
      CanvasRenderingContext2D.prototype.createRadialGradient = () => {
        window.injectionTriggered = true
        throw new Error('test scene failure')
      }
      break
    case 'roundRect':
      delete CanvasRenderingContext2D.prototype.roundRect
      break
    case 'at':
      delete Array.prototype.at
      break
    case 'webgl': {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args)
      }
      break
    }
    case 'storage':
      Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage blocked', 'SecurityError') }
      })
      break
    case 'no-audio':
      window.AudioContext = window.webkitAudioContext = undefined
      break
    case 'blocked-audio':
      window.AudioContext = class {
        constructor() { throw new DOMException('Audio blocked', 'NotAllowedError') }
      }
      break
    case 'suspended-audio':
      window.sourcesCreated = 0
      window.AudioContext = class extends AudioContext {
        constructor(...args) {
          super(...args)
          window.testAudio = this
        }
        createBufferSource() { window.sourcesCreated++; return super.createBufferSource() }
        createOscillator() { window.sourcesCreated++; return super.createOscillator() }
      }
      break
  }
}

async function check(scenario) {
  const page = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:720,height:540}})
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  const mode = () => page.locator('#game').getAttribute('data-mode')
  try {
    await page.addInitScript(inject, scenario)
    await page.goto(url)
    if (scenario === 'prewarm') await page.waitForFunction(() => window.injectionTriggered)
    await page.locator('#start').click()
    if (scenario === 'scene' || scenario === 'prewarm') {
      assert.equal(await mode(), 'error')
      assert.equal(await page.evaluate(() => window.injectionTriggered), true)
      assert.match(await page.locator('#result').textContent(), /Обнови/)
      if (scenario === 'scene') assert.match(errors.shift() || '', /test scene failure/)
      await page.locator('#home').click()
      assert.equal(await mode(), 'menu')
    } else if (scenario === 'webgl') {
      assert.equal(await mode(), 'unsupported')
      assert.match(await page.locator('#heading').textContent(), /WebGL 2/)
      await page.locator('#action').click()
      assert.equal(await mode(), 'menu')
    } else {
      assert.equal(await mode(), 'run')
      await page.waitForFunction(() => Number(document.querySelector('#score').textContent) >= 1)
      if (scenario === 'suspended-audio') {
        await page.waitForFunction(() => window.testAudio.state === 'running' && window.sourcesCreated > 0)
        const before = await page.evaluate(async () => {
          await window.testAudio.suspend()
          return window.sourcesCreated
        })
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('Space')
        await page.waitForTimeout(300)
        assert.equal(await page.evaluate(() => window.sourcesCreated), before, 'Sound queued while suspended')
        await page.evaluate(() => window.testAudio.resume())
        await page.keyboard.press('ArrowRight')
        await page.waitForFunction(n => window.sourcesCreated > n, before)
      }
      await page.keyboard.press('p')
      assert.equal(await mode(), 'paused')
      await page.keyboard.press('m')
      await page.keyboard.press('p')
      assert.equal(await mode(), 'run')
    }
    assert.deepEqual(errors, [])
    console.log('Passed:', scenario)
  } catch (error) {
    console.error(scenario, errors)
    throw error
  } finally {
    await page.close()
  }
}

try {
  for (const scenario of ['webgl','scene','prewarm','roundRect','at','storage','no-audio','blocked-audio','suspended-audio']) {
    await check(scenario)
  }
} finally {
  await browser.close()
}
