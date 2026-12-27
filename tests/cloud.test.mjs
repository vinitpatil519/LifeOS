import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import cloud from '../lib/cloud.js'

function mockBlob() {
  let raw,
    revision = 0
  return {
    async get(path, options) {
      assert.equal(path, 'lifeos/test.json')
      assert.deepEqual(options, {
        access: 'private',
        useCache: false,
        headers: { 'accept-encoding': 'identity' },
      })
      return !raw
        ? null
        : { statusCode: 200, blob: { etag: '"' + revision + '"' }, stream: new Response(raw).body }
    },
    async put(path, body, options) {
      assert.equal(options.access, 'private')
      assert.equal(options.addRandomSuffix, false)
      if (raw && (!options.allowOverwrite || options.ifMatch !== '"' + revision + '"'))
        throw Error('precondition failed')
      raw = body
      revision++
    },
  }
}
const data = { name: 'Test', minutes: 25, tasks: [], events: [], habits: [], logs: {} }
const create = () => cloud.plannerStore(mockBlob(), 'lifeos/test.json')

test('concurrent cloud writes have one winner, including initial creation', async () => {
  const store = create()
  for (let version = 0; version < 2; version++) {
    const result = await Promise.all(
      [10, 20].map((minutes) => store.write({ version, data: { ...data, minutes } }))
    )
    assert.deepEqual(result.map((x) => x.code).sort(), [200, 409])
    assert.deepEqual(result[0].body, result[1].body)
    assert.equal((await store.read()).record.version, version + 1)
  }
})

test('cloud handler handles validation, conditional reads and same-origin updates', async () => {
  const run = cloud.handler(create())
  async function request(method, body, headers = {}, query = {}) {
    const result = {}
    const req = {
      method,
      body,
      headers: {
        'x-lifeos-client': '1',
        'content-type': 'application/json',
        host: 'example.test',
        origin: 'https://example.test',
        ...headers,
      },
      query,
    }
    await run(req, {
      setHeader() {},
      end(raw) {
        result.code = this.statusCode
        result.body = raw && JSON.parse(raw)
      },
    })
    return result
  }
  assert.equal((await request('GET', null, { 'x-lifeos-client': '' })).code, 403)
  assert.equal((await request('PUT', { version: 0, data }, { origin: 'https://wrong.test' })).code, 403)
  assert.equal((await request('PUT', { version: 0, data: {} })).code, 400)
  assert.equal((await request('PUT', { version: 0, data })).code, 200)
  assert.equal((await request('GET', null, { 'x-lifeos-version': '1' })).code, 204)
  assert.deepEqual((await request('GET')).body, { data, version: 1 })
  assert.deepEqual((await request('GET', null, {}, { health: '1' })).body, {
    status: 'ready',
    storage: 'private-blob',
  })
})

test('polls use only a revision hint, fresh checks and writes always use storage', async () => {
  const store = create()
  let reads = 0
  const hints = new Map()
  const cache = {
    async set(key, version) {
      hints.set(key, version)
    },
    async get(key) {
      return hints.get(key)
    },
  }
  const run = cloud.handler(
    {
      ...store,
      read: () => {
        reads++
        return store.read()
      },
    },
    cache
  )
  async function request(version, body, poll = false) {
    const req = {
      method: body ? 'PUT' : 'GET',
      headers: {
        'content-type': 'application/json',
        'x-lifeos-client': '1',
        'x-lifeos-version': String(version),
        'x-lifeos-poll': poll ? '1' : '0',
      },
      body,
    }
    const response = {}
    await run(req, {
      setHeader() {},
      end(raw) {
        response.code = this.statusCode
        response.body = raw && JSON.parse(raw)
      },
    })
    return response
  }
  assert.equal((await request(0, { version: 0, data })).code, 200)
  assert.equal(hints.get('changed-0'), 1)
  assert.equal((await request(1, null, true)).code, 204)
  assert.equal(reads, 0)
  assert.equal((await request(1)).code, 204)
  assert.equal(reads, 1)
  assert.equal((await request(1, { version: 1, data: { ...data, minutes: 40 } })).code, 200)
  assert.equal((await request(1, null, true)).body.data.minutes, 40)
  assert.equal((await request(1, { version: 1, data })).code, 409)
  assert.equal(hints.get('changed-1'), 2)
  assert.equal((await request(2, null, true)).code, 204)
  assert.equal(
    (
      await request(2, {
        version: 2,
        data: { ...data, logs: { '2026-01-01': { note: 'big'.repeat(3000) } } },
      })
    ).code,
    200
  )
  hints.clear()
  assert.equal((await request(2)).body.version, 3)
})
