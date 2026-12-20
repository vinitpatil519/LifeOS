// Use a disposable object to check the real SDK and private store before releasing a build.
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import * as blob from '@vercel/blob'
import cloud from './cloud.js'
const key = 'checks/' + randomUUID() + '.json'
const store = cloud.plannerStore(blob, key)
const data = {name:'Storage check',minutes:25,tasks:[],events:[],habits:[],logs:{}}
try {
  assert.equal((await store.write({version:0,data})).code,200)
  const result = await store.read()
  assert.deepEqual(result.record,{version:1,data})
  assert.equal((await store.write({version:1,data:{...data,minutes:30}})).code,200)
  assert.equal((await store.write({version:1,data})).code,409)
  assert.equal((await store.read()).record.data.minutes,30)
  console.log('LifeOS private storage write, read, conditional update and stale-write checks passed')
} finally {
  await blob.del(key)
}
