import { test } from 'node:test'
import assert from 'node:assert/strict'
import browserStore from '../public/storage.js'

test('a full quota preserves existing records and reports in-memory edits honestly', () => {
  const data = new Map([
    ['planner', '{"name":"Test"}'],
    ['look', '{'],
  ])
  let full = true,
    warning = false
  const store = browserStore(
    () => ({
      getItem: (k) => data.get(k) ?? null,
      setItem(k, v) {
        if (full) throw Error('quota')
        data.set(k, v)
      },
      removeItem: (k) => data.delete(k),
    }),
    () => {
      warning = true
    }
  )
  assert.equal(store.setItem('draft', 'one'), false)
  assert.ok(warning)
  assert.deepEqual(store.readJSON('planner', null), { name: 'Test' })
  assert.deepEqual(store.readJSON('look', {}), {})
  assert.equal(store.getItem('draft'), 'one')
  full = false
  assert.equal(store.setItem('draft', 'two'), true)
  assert.equal(data.get('draft'), 'two')
})
