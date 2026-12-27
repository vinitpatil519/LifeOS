// Only the server talks to CalDAV. The calendar holds a one-way projection
// of time blocks, never a copy of the planner or its journal.
const { createHash, createCipheriv, createDecipheriv, randomBytes } = require('node:crypto')
const valid = require('../public/validate.js')
const days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const localTime = (date, time) => date.replaceAll('-', '') + 'T' + time.replace(':', '') + '00'
const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 32)

function fold(line) {
  let output = '',
    bytes = 0
  for (const char of line) {
    const size = Buffer.byteLength(char)
    if (bytes + size > 75) {
      output += '\r\n '
      bytes = 1
    }
    output += char
    bytes += size
  }
  return output
}

function calendarEvent(item, version, now = new Date()) {
  const summary = item.title.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n')
  const fields = [
    'SUMMARY:' + summary,
    'DTSTART:' + localTime(item.date, item.start),
    'DTEND:' + localTime(item.date, item.end),
  ]
  if (item.repeat) {
    fields.push('RRULE:FREQ=WEEKLY;BYDAY=' + item.repeat.map((i) => days[i]).join(','))
    for (const d of item.excluded || []) fields.push('EXDATE:' + localTime(d, item.start))
  }
  const signature = hash(fields.join('\n'))
  const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LifeOS//Planner//EN',
    'BEGIN:VEVENT',
    'UID:lifeos-' + item.id + '@lifeos.local',
    'DTSTAMP:' + stamp,
    'SEQUENCE:' + version,
    'X-LIFEOS-REV:' + signature,
    ...fields,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  return { signature, ics: lines.map(fold).join('\r\n') }
}

function checkURL(input) {
  const url = new URL(input)
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    !/(^|\.)icloud\.com$/.test(url.hostname)
  )
    throw Error('Invalid iCloud URL')
  return url
}
function transport(credentials) {
  const signal = AbortSignal.timeout(25000)
  return {
    headers: {
      authorization:
        'Basic ' + Buffer.from(credentials.username + ':' + credentials.password).toString('base64'),
    },
    fetch: (input, init) => fetch(checkURL(input), { ...init, signal, redirect: 'error' }),
  }
}
async function discover(credentials) {
  const dav = require('tsdav')
  const client = await dav.createDAVClient({
    serverUrl: 'https://caldav.icloud.com',
    credentials,
    authMethod: 'Basic',
    defaultAccountType: 'caldav',
    fetch: transport(credentials).fetch,
  })
  const calendars = (await client.fetchCalendars()).filter(
    (c) => c.displayName === 'LifeOS' && (!c.components?.length || c.components.includes('VEVENT'))
  )
  if (calendars.length !== 1) return null
  return checkURL(calendars[0].url).href
}

async function reconcile(record, connection, dav = require('tsdav')) {
  if (!valid(record?.data) || !Number.isSafeInteger(record.version) || record.version < 1)
    throw Error('Missing planner')
  const calendar = { url: checkURL(connection.url).href }
  const auth = transport(connection)
  const blocks = new Map(
    // Only events recur. The validator does not check recurrence fields on tasks, so drop them.
    [...record.data.tasks.map((t) => ({ ...t, repeat: undefined })), ...record.data.events]
      .filter((x) => x.start && !x.sample)
      .map((x) => [x.id, x])
  )
  const objects = await dav.fetchCalendarObjects({
    calendar,
    ...auth,
    useMultiGet: false,
    urlFilter: (url) => /\/lifeos-[a-z0-9]{1,40}\.ics$/.test(url),
  })
  const managed = new Map()
  for (const obj of objects) {
    const text = String(obj.data).replace(/\r?\n[ \t]/g, '')
    const id = text.match(/^UID:lifeos-([a-z0-9]{1,40})@lifeos\.local\r?$/im)?.[1]
    if (!id || obj.url !== new URL('lifeos-' + id + '.ics', calendar.url.replace(/\/?$/, '/')).href) continue
    if (!obj.etag || !/^X-LIFEOS-REV:[0-9a-f]{32}\r?$/im.test(text))
      throw Error('Unrecognized calendar entry')
    managed.set(id, { ...obj, data: text })
  }
  const jobs = []
  for (const [id, item] of blocks) {
    const { signature, ics } = calendarEvent(item, record.version)
    const current = managed.get(id)
    if (!current)
      jobs.push(() =>
        dav.createCalendarObject({ calendar, ...auth, filename: 'lifeos-' + id + '.ics', iCalString: ics })
      )
    else if (!current.data.split(/\r?\n/).includes('X-LIFEOS-REV:' + signature)) {
      jobs.push(() => dav.updateCalendarObject({ calendarObject: { ...current, data: ics }, ...auth }))
    }
  }
  for (const [id, current] of managed) {
    if (!blocks.has(id)) jobs.push(() => dav.deleteCalendarObject({ calendarObject: current, ...auth }))
  }
  for (let i = 0; i < jobs.length; i += 4) {
    const results = await Promise.all(jobs.slice(i, i + 4).map((run) => run()))
    if (results.some((r) => !r.ok)) throw Error('Calendar write failed')
  }
  return blocks.size
}

// Keep the encryption key separate from the private Blob record.
function seal(value, key) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
function open(value, key) {
  const bytes = Buffer.from(value, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
  cipher.setAuthTag(bytes.subarray(12, 28))
  return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8'))
}
function service({ vault, key, read, find = discover, publish = reconcile }) {
  return async (body, canManage) => {
    if (key?.length !== 32) return { available: false }
    const action = body?.action
    if (action === 'disconnect' && canManage) {
      await vault.remove()
      return { available: true, connected: false }
    }
    if (action === 'connect' && canManage) {
      const { username, password } = body
      if (
        typeof username !== 'string' ||
        username.length > 254 ||
        !/^\S+@[^\s:]+$/.test(username) ||
        typeof password !== 'string' ||
        !/^([a-z]{4}-){3}[a-z]{4}$/i.test(password)
      )
        return { error: 'Use your Apple Account email and a four-part app-specific password.' }
      let url
      try {
        url = await find({ username, password })
      } catch {
        return { error: 'Could not sign in to iCloud. Check the app-specific password and try again.' }
      }
      if (!url) return { error: 'Create one iCloud calendar named LifeOS, then try again.' }
      await vault.save(seal({ username, password, url }, key))
      return { available: true, connected: true }
    }
    if (!['sync', 'status'].includes(action))
      return { error: 'Manage Calendar from the paired computer or the private site.' }
    const raw = await vault.load()
    if (!raw || action === 'status') return { available: true, connected: !!raw, canManage }
    const record = await read()
    if (!record.data) return { available: true, connected: true, waiting: true }
    const count = await publish(record, open(raw, key))
    return { available: true, connected: true, count, version: record.version }
  }
}
module.exports = { calendarEvent, reconcile, service, seal, open }
