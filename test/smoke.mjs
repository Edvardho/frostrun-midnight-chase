import assert from 'node:assert/strict'
import './workspace.mjs'
import {chromium} from 'playwright'

// Exercise the exact deliverable with its real clock and renderer, offline.
const url = new URL('../index.html', import.meta.url).href
const browser = await chromium.launch({...(process.env.FROST_NATIVE?{channel:'chrome'}:{}), args: ['--enable-gpu','--enable-unsafe-swiftshader']})

async function checkDevice(touch) {
  const label = touch ? 'Mobile' : 'Desktop'
  const page = await browser.newPage({
    offline: true,
    isMobile: touch,
    hasTouch: touch,
    viewport: touch ? {width:390, height:844} : {width:1024, height:640}
  })
  const errors = [], external = []
  page.on('pageerror', e => errors.push(e.stack || e.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('requestfailed', req => errors.push(req.url().slice(0,200)))
  page.on('request', req => {
    if (req.url() !== url && !/^(data|blob):/.test(req.url())) external.push(req.url())
  })
  const find = selector => page.locator(selector)
  const activate = id => touch ? find(id).tap() : find(id).click()
  const number = async id => Number(await find(id).textContent())
  const mode = async name => {
    assert.equal(await find('#game').getAttribute('data-mode'), name)
  }
  const waitMetres = async (target, hint) => {
    await page.waitForFunction(({target, hint}) => {
      if (+document.querySelector('#metres').textContent < target) return false
      const cue = document.querySelector('#cue')
      if (hint && (!cue.checkVisibility() || !cue.textContent.toLowerCase().includes(hint))) {
        throw new Error(`Missing hint "${hint}" at ${target} m`)
      }
      return true
    }, {target, hint}, {timeout: 45_000})
  }
  const input = async key => {
    if (!touch) return page.keyboard.press(key)
    const [dx,dy] = {ArrowLeft:[-95,0], ArrowRight:[95,0], ArrowUp:[0,-95]}[key]
    // Send trusted touchscreen gestures, including the browser's pointer capture.
    const send = (type, fraction) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: fraction == null ? [] : [{x:195+dx*fraction, y:580+dy*fraction}]
    })
    // Queue in protocol order without waiting a rendered frame between each event.
    await Promise.all([send('touchStart',0), send('touchMove',1), send('touchEnd')])
  }
  const cdp = touch && await page.context().newCDPSession(page)
  try {
    await page.goto(url)
    await mode('menu')
    await page.locator('h1 img').evaluate(image => image.decode())
    assert.equal(await find('.keys').isVisible(), !touch)
    assert.equal(await find('.touch').isVisible(), touch)
    assert.equal(await find('#speaker').getAttribute('aria-label'), 'Выключить звук')
    await activate('#speaker')
    assert.equal(await find('#speaker use').getAttribute('href'), '#mute')
    await page.reload()
    assert.equal(await find('#speaker').getAttribute('aria-label'), 'Включить звук')
    await activate('#how')
    await mode('guide')
    assert.match(await find('#guide').textContent(), /600.*Деда Мороза/)
    await activate('#closeHelp')
    await mode('menu')
    if (touch) {
      await activate('#start')
    } else {
      await activate('#how')
      await activate('#action')
    }
    await mode('run')
    assert(await find('#view').evaluate(canvas => !canvas.getContext('webgl2').isContextLost()))
    assert(await find('#hud').isVisible())
    await waitMetres(12, 'влево')
    await input('ArrowLeft')
    await waitMetres(27)
    assert.equal(await find('.hearts .lost').count(), 0, 'Did not dodge the courier')
    assert(await number('#score') >= 6)
    await Promise.all([waitMetres(40, touch ? 'вверх' : 'барьер'), waitMetres(41)])
    await input('ArrowUp')
    await waitMetres(52)
    assert.equal(await find('.hearts .lost').count(), 0, 'Failed to jump the barrier')
    await input('ArrowRight')
    await waitMetres(74)
    assert.equal(await find('.hearts .lost').count(), 0, 'Failed to return to center')
    const starsAt74 = await number('#score')
    assert(starsAt74 >= 14)
    await activate('#hold')
    await mode('paused')
    const pausedAt = await number('#metres')
    await activate('#speaker')
    assert.equal(await find('#speaker use').getAttribute('href'), '#sound')
    await page.waitForTimeout(300)
    assert.equal(await number('#metres'), pausedAt)
    assert.match(await find('#action').textContent(), /Продолжить/)
    await activate('#action')
    await waitMetres(pausedAt + 2)
    if (!touch) {
      await page.keyboard.press('Escape')
      await mode('paused')
      await page.keyboard.press('p')
      await mode('run')
    }
    await activate('#hold')
    const score = await number('#score')
    await activate('#home')
    await mode('menu')
    assert.equal(await number('#best'), score)
    await page.reload()
    assert.equal(await number('#best'), score)
    if (!touch) {
      await activate('#start')
      await find('#game[data-mode="lost"]').waitFor({timeout:60_000})
      assert.match(await find('#result').textContent(), /\d+ м/)
      await activate('#action')
      await mode('run')
      assert.equal(await find('.hearts .lost').count(), 0)
      assert.equal(await number('#score'), 0)
    } else {
      await activate('#tracks')
      await find('#trackInput').fill('42')
      await activate('#action')
      await waitMetres(13, 'влево')
      await input('ArrowLeft')
      await waitMetres(28)
      await input('ArrowRight')
      await waitMetres(34, 'короб')
      await input('ArrowRight')
      await waitMetres(40, 'вверх')
      await input('ArrowUp')
      await waitMetres(51)
      assert.equal(await find('.hearts .lost').count(), 0, 'Centre-to-right touch tutorial')
      await activate('#hold')
      assert.equal(await find('#trackCode').textContent(), '000042')
      await activate('#alternate')
      await mode('run')
      await activate('#hold')
      assert.equal(await find('#trackCode').textContent(), '000042')
      assert((await number('#metres')) < 10)
      console.log('Touch: centre warning, right jump and replay 000042 passed.')
    }
    assert.deepEqual(external, [])
    assert.deepEqual(errors, [])
    console.log(`${label}: offline run, ${starsAt74} stars at 74 m, no damage, browser errors or external requests.`)
  } catch (error) {
    console.error(label, await find('#game').getAttribute('data-mode'), await number('#metres'),
      await number('#score'), errors, external)
    throw error
  } finally {
    await page.close()
  }
}

try {
  await checkDevice(false)
  await checkDevice(true)
} finally {
  await browser.close()
}
