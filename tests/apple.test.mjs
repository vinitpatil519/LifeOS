import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { randomBytes } from 'node:crypto'
import apple from '../lib/apple.js'
import handler from '../api/calendar.js'

const block = {
  id: 'b1',
  title: 'Lunch, tea; review',
  date: '2026-12-27',
  start: '11:30',
  end: '12:15',
  cat: 0,
  done: false,
}
const record = {
  version: 4,
  data: {
    name: 'Test',
    minutes: 25,
    tasks: [block],
    habits: [],
    logs: { '2026-12-27': { note: 'private journal' } },
    events: [],
  },
}
const connection = {
  username: 'user@example.com',
  password: 'xxxx-xxxx-xxxx-xxxx',
  url: 'https://caldav.icloud.com/1/calendars/lifeos/',
}

test('iCalendar uses stable UIDs, floating local times, recurrence exceptions, and UTF-8 folding', () => {
  const { ics } = apple.calendarEvent(
    { ...block, repeat: [0, 3], excluded: ['2026-12-30'], title: block.title + '\nTEST:' + '📖'.repeat(70) },
    4
  )
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75)
  const flat = ics.replaceAll('\r\n ', '')
  assert.ok(flat.includes('UID:lifeos-b1@lifeos.local\r\n'))
  assert.ok(flat.includes('DTSTART:20261227T113000\r\nDTEND:20261227T121500'))
  assert.ok(flat.includes('SUMMARY:Lunch\\, tea\\; review\\nTEST:'))
  assert.ok(flat.includes('RRULE:FREQ=WEEKLY;BYDAY=SU,WE\r\nEXDATE:20261230T113000'))
})

test('CalDAV retries are idempotent, edits retain identity and unscheduling only removes owned blocks', async () => {
  const writes = [],
    objects = [{ url: connection.url + 'other.ics', data: 'UID:other' }]
  const dav = {
    fetchCalendarObjects: async () => objects,
    createCalendarObject: async ({ filename, iCalString }) => {
      assert.ok(!iCalString.includes('private journal'))
      assert.ok(!/RRULE|EXDATE|INJECTED/.test(iCalString))
      writes.push('create')
      objects.push({ url: connection.url + filename, data: iCalString, etag: 'one' })
      return { ok: true }
    },
    updateCalendarObject: async ({ calendarObject }) => {
      assert.equal(calendarObject.etag, 'one')
      assert.ok(calendarObject.data.includes('SUMMARY:Updated'))
      objects[1] = { ...calendarObject, etag: 'two' }
      writes.push('update')
      return { ok: true }
    },
    deleteCalendarObject: async ({ calendarObject }) => {
      assert.equal(calendarObject.etag, 'two')
      assert.equal(calendarObject.url, connection.url + 'lifeos-b1.ics')
      writes.push('delete')
      return { ok: true }
    },
  }
  const next = structuredClone(record)
  Object.assign(next.data.tasks[0], { repeat: [0], excluded: ['x\r\nINJECTED:1'] })
  next.data.tasks.push(
    { ...block, id: 'sample', sample: true },
    { id: 'untimed', date: block.date, cat: 0, done: false, title: 'Untimed' }
  )
  assert.equal(await apple.reconcile(next, connection, dav), 1)
  await apple.reconcile(next, connection, dav)
  next.data.tasks[0].title = 'Updated'
  await apple.reconcile(next, connection, dav)
  delete next.data.tasks[0].start
  delete next.data.tasks[0].end
  assert.equal(await apple.reconcile(next, connection, dav), 0)
  assert.deepEqual(writes, ['create', 'update', 'delete'])
  await assert.rejects(apple.reconcile({ version: 0, data: null }, connection, dav))
  await assert.rejects(apple.reconcile(record, { ...connection, url: 'https://other.test/' }, dav))
})

test('calendar secrets stay outside planner records and management requires a private connection', async () => {
  let raw,
    attempts = 0
  const service = apple.service({
    vault: {
      load: () => raw,
      remove: () => {
        raw = null
      },
      save: (v) => {
        raw = v
      },
    },
    key: randomBytes(32),
    read: async () => record,
    find: async () => connection.url,
    publish: async (r, c) => {
      assert.deepEqual(r, record)
      assert.deepEqual(c, connection)
      attempts++
      return 1
    },
  })
  const request = { action: 'connect', ...connection }
  assert.ok((await service(request, false)).error)
  assert.ok((await service({ ...request, password: 'wrong' }, true)).error)
  assert.equal(raw, undefined)
  assert.deepEqual(await service(request, true), { available: true, connected: true })
  assert.ok(!raw.includes(connection.password) && !raw.includes(connection.username))
  assert.equal((await service({ action: 'sync' }, false)).count, 1)
  assert.ok((await service({ action: 'disconnect' }, false)).error)
  await service({ action: 'disconnect' }, true)
  assert.equal((await service({ action: 'sync' }, false)).connected, false)
  assert.equal(attempts, 1)
})

test('hosted calendar rejects cross-site calls and stays disabled on previews', async () => {
  const previous = process.env.VERCEL_ENV
  try {
    process.env.VERCEL_ENV = 'preview'
    for (const [origin, code] of [
      ['https://another.test', 403],
      ['https://planner.test', 200],
    ]) {
      const res = {
        setHeader() {},
        end(body) {
          this.body = JSON.parse(body)
        },
      }
      await handler(
        {
          headers: {
            origin,
            host: 'planner.test',
            'x-lifeos-client': '1',
            'content-type': 'application/json',
          },
          method: 'POST',
          body: { action: 'sync' },
        },
        res
      )
      assert.equal(res.statusCode, code)
      if (code === 200) assert.equal(res.body.available, false)
    }
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV = previous
  }
})

test('the installed DAV client sends conditional writes and parses iCloud-style multistatus responses', async (t) => {
  let stored = '',
    writes = 0
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input)
    assert.equal(url.hostname, 'caldav.icloud.com')
    const headers = new Headers(init.headers)
    assert.match(headers.get('authorization'), /^Basic /)
    if (init.method === 'REPORT') {
      const entry = stored
        ? `<d:response><d:href>/1/calendars/lifeos/lifeos-b1.ics</d:href>
      <d:propstat><d:prop><d:getetag>"sample"</d:getetag><c:calendar-data><![CDATA[${stored}]]></c:calendar-data></d:prop>
      <d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`
        : ''
      return new Response(
        `<d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">${entry}</d:multistatus>`,
        { status: 207, headers: { 'Content-Type': 'application/xml' } }
      )
    }
    assert.equal(url.href, connection.url + 'lifeos-b1.ics')
    if (!stored) assert.equal(headers.get('if-none-match'), '*')
    else assert.equal(headers.get('if-match'), '"sample"')
    writes++
    stored = init.method === 'DELETE' ? '' : init.body
    return new Response(null, { status: 204 })
  })
  const next = structuredClone(record)
  await apple.reconcile(next, connection)
  assert.ok(stored.includes('SUMMARY:Lunch'))
  await apple.reconcile(next, connection)
  assert.equal(writes, 1)
  next.data.tasks[0].start = '11:20'
  await apple.reconcile(next, connection)
  assert.equal(writes, 2)
  next.data.tasks = []
  await apple.reconcile(next, connection)
  assert.equal(stored, '')
  assert.equal(writes, 3)
})
