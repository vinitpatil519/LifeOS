import './browser-env.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import binary from '@sparticuz/chromium'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handler } from '../server.mjs'

binary.setGraphicsMode = false
const dir = mkdtempSync(join(tmpdir(), 'lifeos-test-'))
const token = 'a'.repeat(48)
const server = createServer(handler(dir, token))
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const browser = await chromium.launch({
  args: [...binary.args, '--disable-gpu'],
  executablePath: await binary.executablePath(),
})
try {
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Kolkata',
    viewport: { width: 1366, height: 920 },
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.setDefaultTimeout(6500)
  const act = (name) =>
    page
      .locator('[data-action="' + name + '"]:visible')
      .first()
      .click()
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('lifeos.v1')))
  const fill = (name, v) => page.locator('dialog [name="' + name + '"]').fill(v)
  const submit = () => page.locator('dialog form button.primary').click()
  await page.goto(pathToFileURL(resolve('public/index.html')).href)
  assert.equal((await read()).tasks.length, 0)
  await act('new:task')
  await fill('title', 'Write proposal')
  await page.check('dialog [name=scheduled]')
  await page.check('dialog [name=top]')
  await submit()
  const task = (await read()).tasks[0]
  assert.equal(task.start, '09:00')
  await page.locator('.cb-plan .cb-check').click()
  assert.equal((await read()).tasks[0].done, true)
  assert.equal(await page.locator('.cb-meter small').innerText(), '1 of 1 done')
  await page.locator('#inbox').fill('Get groceries\nDentist 5pm')
  await act('sort')
  assert.equal((await read()).events.length, 1)
  await page.locator('#note').fill('Remember this')
  await act('adjust:water:1')
  await act('palette')
  await act('scheme:pastel')
  await act('mode:dark')
  await act('close')
  await page.reload()
  assert.equal(await page.locator('#note').inputValue(), 'Remember this')
  assert.equal(await page.locator('html').getAttribute('data-palette'), 'pastel')
  assert.equal(await page.locator('.cb').getAttribute('data-theme'), 'dark')
  await act('edit:task:' + task.id)
  await page.uncheck('dialog [name=scheduled]')
  await submit()
  assert.equal((await read()).tasks.find((t) => t.id === task.id).start, undefined)
  await act('go:Insights')
  await page.locator('.cb-plot button').first().click()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('.cb-months p').innerText(), /Feb/)
  for (const width of [1366, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    for (const view of [
      'Insights',
      'Overview',
      'Tasks',
      'Habits',
      'Journal',
      'Me',
      'Year',
      'Calendar',
      'Week',
    ]) {
      await page.evaluate((view) => navigate(view), view)
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(scroll <= width + 1, view + ' ' + width + ' overflow ' + scroll)
    }
  }
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForSelector('.cb-gauge')
  await page.fill('#quick', 'Standalone 10am')
  await page.press('#quick', 'Enter')
  await page.reload()
  assert.ok((await read()).events.some((e) => e.title === 'Standalone'))
  await page.evaluate(() => localStorage.setItem('lifeos.v1', '{bad'))
  await page.reload()
  await page.waitForSelector('[data-action=rawBackup]')
  assert.equal(await page.evaluate(() => localStorage.getItem('lifeos.v1')), '{bad')
  const base = 'http://127.0.0.1:' + server.address().port
  await page.goto(base + '/#pair=' + token)
  await page.waitForFunction(() => document.querySelector('#storageState')?.textContent === 'Synced')
  await act('go:Me')
  await act('apple')
  await page.waitForSelector('dialog input[name=password]')
  await act('close')
  await act('go:Overview')
  await page.fill('#quick', 'Walk 7pm')
  await page.press('#quick', 'Enter')
  await page.waitForFunction(() => localStorage.getItem('lifeos.version') === '2')
  const saved = await (
    await fetch(base + '/api/planner', { headers: { authorization: 'Bearer ' + token } })
  ).json()
  assert.equal(saved.data.events[0].title, 'Walk')
  await act('expand')
  const play = () => page.locator('dialog [data-action=play]').click()
  await play()
  assert.match(await page.title(), /^\d+:\d\d · Focus · LifeOS$/)
  await act('close')
  await act('go:Tasks')
  await act('play')
  const paused = await page.title()
  assert.match(paused, /^\d+:\d\d · Paused · LifeOS$/)
  // Disable the page clock on reload to exercise the worker on its own.
  await page.addInitScript(() => {
    const interval = window.setInterval
    window.setInterval = (fn, ms, ...args) => (ms === 1000 ? 0 : interval(fn, ms, ...args))
  })
  await page.reload()
  assert.equal(await page.title(), paused)
  await act('expand')
  await play()
  await page.locator('dialog [data-action=reset]').click()
  assert.equal(await page.title(), 'LifeOS · Today')
  await play()
  // Headless Playwright emulates a foreground tab.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    timer.end = Date.now() + 1800
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await page.title(), '00:02 · Focus · LifeOS')
  await page.waitForFunction(() => document.title === '00:00 · Done · LifeOS')
  await page.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await page.title(), 'LifeOS · Today')
  assert.equal(await page.evaluate(() => db.logs[today()].focus), 25)
  assert.deepEqual(errors, [])
  console.log(
    'LifeOS dashboard PASS · tasks, capture, reload, themes, insights, recovery, LAN, calendar and focus tab timer'
  )
} finally {
  server.close()
  rmSync(dir, { recursive: true, force: true })
  await browser.close()
}
