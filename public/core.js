'use strict'

const pad = (n) => String(n).padStart(2, '0')
const key = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const date = (s) => new Date(s + 'T12:00:00')
const today = () => key(new Date())
function shift(s, n) {
  let d = date(s)
  d.setDate(d.getDate() + n)
  return key(d)
}
const fmt = (s, opts) => date(s).toLocaleDateString('en-US', opts)
const full = (s) => fmt(s, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const short = (s) => fmt(s, { month: 'short', day: 'numeric' })
const week = (s) => Array.from({ length: 7 }, (_, i) => shift(s, i - ((date(s).getDay() + 6) % 7)))
const time = (s) => (+s.slice(0, 2) % 12 || 12) + s.slice(2) + (+s.slice(0, 2) < 12 ? ' AM' : ' PM')
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

const logFor = (s = day) => db.logs[s] || {}
const onDay = (type, s = day) => db[type].filter((x) => x.date === s)
const count = (rows) => rows.filter((x) => x.done).length

function streak(h) {
  let n = 0,
    d = day > today() ? today() : day
  if (!due(h, d) || (d === today() && !h.dates.includes(d))) d = shift(d, -1)
  for (let j = 0; j < 7 * (h.dates.length + 1); j++, d = shift(d, -1)) {
    if (!due(h, d)) continue
    if (!h.dates.includes(d)) break
    n++
  }
  return n
}
