// Use a disposable object to check the real SDK and private store before releasing a build.
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import * as blob from '@vercel/blob'
import cloud from './cloud.js'
const key = 'checks/' + randomUUID() + '.json'
const store = cloud.plannerStore(blob, key)
// Exercise conditional updates with a planner large enough for HTTP compression.
const data = {
  name: 'Storage check',
  minutes: 25,
  tasks: [],
  events: [],
  habits: [],
  logs: {
    '2026-01-01': { note: 'A sample entry for the storage test. '.repeat(220) },
  },
}
try {
  assert.equal((await store.write({ version: 0, data })).code, 200)
  const result = await store.read()
  assert.equal(result.etag, (await blob.head(key)).etag)
  assert.deepEqual(result.record, { version: 1, data })
  assert.equal((await store.write({ version: 1, data: { ...data, minutes: 30 } })).code, 200)
  assert.equal((await store.write({ version: 1, data })).code, 409)
  assert.equal((await store.read()).record.data.minutes, 30)
  console.log('LifeOS private storage write, read, conditional update and stale-write checks passed')
} finally {
  await blob.del(key)
}
