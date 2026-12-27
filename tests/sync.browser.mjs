import './browser-env.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import binary from '@sparticuz/chromium'
import { handler } from '../server.mjs'
import cloud from '../lib/cloud.js'
import { getCache } from '@vercel/functions'

// Run the production client and API with a disposable planner and two independent storage areas.
let record = { version: 1, data: { name: 'Test', minutes: 25, tasks: [], events: [], habits: [], logs: {} } }
let failWrites = false
const api = cloud.handler(
  {
    async read() {
      return { record }
    },
    async write(change) {
      if (change.version !== record.version) return { code: 409, body: record }
      record = { version: record.version + 1, data: change.data }
      return { code: 200, body: record }
    },
  },
  getCache()
)
const day = new Date().toLocaleDateString('en-CA')
const readings = {
  health: { [day]: { steps: 6230, kcal: 312, km: 4.57 } },
  claude: {
    five_hour: { used: 38, resets: Math.floor(Date.now() / 1000) + 8000 },
    seven_day: { used: 61, resets: Math.floor(Date.now() / 1000) - 5 },
  },
}
const assets = handler('.', 'unused')
const html = readFileSync('public/index.html', 'utf8').replace(
  '<head>',
  '<head><meta name="lifeos-cloud" content="vercel">'
)
const server = createServer(async (req, res) => {
  if (req.url === '/') return res.end(html)
  if (req.url === '/api/calendar') return res.end('{"connected":false}')
  if (req.url === '/api/signals') return res.end(JSON.stringify(readings))
  if (req.url !== '/api/planner') return assets(req, res)
  if (req.method === 'PUT') {
    if (failWrites) {
      res.statusCode = 503
      return res.end('{}')
    }
    let raw = ''
    for await (const part of req) raw += part
    req.body = JSON.parse(raw)
    req.headers.origin = 'https://' + req.headers.host
  }
  await api(req, res)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
binary.setGraphicsMode = false
const browser = await chromium.launch({
  args: [...binary.args.filter((arg) => arg !== '--single-process'), '--disable-gpu'],
  executablePath: await binary.executablePath(),
})
try {
  const desktop = await browser.newPage({ reducedMotion: 'reduce' })
  const phone = await browser.newPage({
    reducedMotion: 'reduce',
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const errors = []
  for (const page of [desktop, phone]) {
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(8000)
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => localStorage.getItem('lifeos.version') === '1')
  }
  for (const page of [desktop, phone]) {
    await page.waitForFunction(() => document.querySelector('.cb-ring b')?.textContent === '62%')
    assert.match(await page.locator('.cb-steps dl').innerText(), /312\s*kcal[^]*6,230[^]*4\.57\s*km/)
    // A window past its reset time is full again.
    assert.match(
      await page.locator('.cb-limits').innerText(),
      /62% left[^]*Resets in 2h[^]*100% left[^]*Window reset/
    )
  }
  const add = async (page, title) => {
    await page.fill('#quick', title)
    await page.press('#quick', 'Enter')
  }
  const version = async (page, v) =>
    page.waitForFunction((v) => localStorage.getItem('lifeos.version') === String(v), v)
  await add(desktop, 'Read on phone')
  await version(phone, 2)
  assert.equal(await phone.evaluate(() => db.tasks[0].title), 'Read on phone')
  await add(phone, 'Read on desktop')
  await version(desktop, 3)
  assert.equal(await desktop.evaluate(() => db.tasks[0].title), 'Read on desktop')
  failWrites = true
  await add(desktop, 'Keep through interruption')
  await desktop.waitForSelector('.syncAlert:visible')
  assert.equal(await desktop.evaluate(() => localStorage.getItem('lifeos.pending')), '1')
  failWrites = false
  await desktop.reload()
  await version(phone, 4)
  assert.equal(await phone.evaluate(() => db.tasks.length), 3)
  assert.equal(await desktop.evaluate(() => localStorage.getItem('lifeos.pending')), null)
  assert.deepEqual(errors, [])
  console.log('LifeOS cloud sync PASS · desktop to phone, phone to desktop and recovery after failed save')
} finally {
  server.close()
  await browser.close()
}
