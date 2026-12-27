import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import signals from '../lib/signals.js'
import { merge } from '../tools/claude-usage.mjs'

function setup() {
  const cached = new Map()
  let raw = null,
    offline = false
  const cache = { get: async (k) => cached.get(k) ?? null, set: async (k, v) => void cached.set(k, v) }
  const blob = {
    async get() {
      if (offline) throw Error('offline')
      return raw && { statusCode: 200, stream: new Response(raw).body }
    },
    async put(path, body, options) {
      assert.equal(options.access, 'private')
      raw = body
    },
  }
  const run = signals.handler(signals.signalStore(blob, cache, 'test'))
  const request = async (method, body, headers = {}) => {
    const out = {}
    await run(
      {
        method,
        body,
        headers: { host: 'x.test', 'x-lifeos-client': '1', 'content-type': 'application/json', ...headers },
      },
      {
        setHeader() {},
        end: (text) => (out.body = JSON.parse(text)),
        set statusCode(c) {
          out.code = c
        },
      }
    )
    return out
  }
  return { request, evict: () => cached.clear(), fail: (v) => (offline = v) }
}
const health = { date: '2026-12-27', steps: '6,230', kcal: 312.4, km: '4.567' }

test('health readings are parsed, kept per day and survive cache eviction', async () => {
  const { request, evict, fail } = setup()
  assert.equal((await request('POST', { health })).code, 200)
  assert.equal(
    (await request('POST', { health: { date: '2026-12-26', steps: 1, kcal: '', km: 0 } })).code,
    200
  )
  evict()
  const expected = {
    '2026-12-26': { steps: 1, kcal: 0, km: 0 },
    '2026-12-27': { steps: 6230, kcal: 312, km: 4.57 },
  }
  assert.deepEqual((await request('GET')).body, { health: expected, claude: null })
  fail(true)
  assert.equal((await request('POST', { health: { ...health, steps: 9 } })).code, 503)
  fail(false)
  assert.deepEqual((await request('GET')).body.health, expected)
})

test('invalid and cross-site readings are rejected', async () => {
  const { request } = setup()
  for (const bad of [
    {},
    { health: { ...health, date: '2026-02-30' } },
    { health: { ...health, steps: -1 } },
    { health: { ...health, km: 'far' } },
    { claude: { five_hour: { used: 101, resets: 5 } } },
  ])
    assert.equal((await request('POST', bad)).code, 400)
  assert.equal((await request('POST', { health }, { 'sec-fetch-site': 'cross-site' })).code, 403)
  assert.equal((await request('POST', { health }, { origin: 'https://evil.test' })).code, 403)
  assert.equal((await request('GET', null, { 'x-lifeos-client': undefined })).code, 403)
})

test('claude usage ignores stale sessions and accepts a new window', async () => {
  const limit = (used_percentage, resets_at) => ({ five_hour: { used_percentage, resets_at } })
  const first = merge({}, limit(40.2, 10000))
  assert.deepEqual(first, { five_hour: { used: 40, resets: 10000 } })
  assert.deepEqual(merge(first, limit(30, 10000)), first)
  assert.deepEqual(merge(first, limit(90, 1000)), first)
  assert.deepEqual(merge(first, undefined), first)
  assert.equal(merge(first, limit(2, 28000)).five_hour.used, 2)
  const { request } = setup()
  assert.equal((await request('POST', { claude: first })).code, 200)
  assert.deepEqual((await request('GET')).body.claude, first)
})
