// Readings pushed from outside the planner: Apple Health totals (iPhone Shortcut)
// and Claude usage (Claude Code status line). Kept apart from the planner record
// so a push never conflicts with an edit.
const isDay = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
// Shortcuts sends numbers as text, sometimes with grouping commas. An empty sum means zero.
function amount(value, max) {
  const n = Number(String(value ?? '').replace(/,/g, ''))
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null
}
function parseHealth(body) {
  const steps = amount(body?.steps, 200000),
    kcal = amount(body?.kcal, 20000),
    km = amount(body?.km, 500)
  if (!isDay(body?.date) || steps === null || kcal === null || km === null) return null
  return {
    date: body.date,
    steps: Math.round(steps),
    kcal: Math.round(kcal),
    km: Math.round(km * 100) / 100,
  }
}
function parseClaude(body) {
  const result = {}
  for (const name of ['five_hour', 'seven_day']) {
    if (body?.[name] == null) continue
    const { used, resets } = body[name]
    if (
      typeof used !== 'number' ||
      !(used >= 0 && used <= 100) ||
      !Number.isSafeInteger(resets) ||
      resets < 1
    )
      return null
    result[name] = { used, resets }
  }
  return Object.keys(result).length ? result : null
}

function signalStore(blob, cache, path) {
  async function load() {
    const result = await blob.get(path, { access: 'private', useCache: false })
    if (!result) return {}
    if (result.statusCode !== 200) throw Error('Health storage unavailable')
    return new Response(result.stream).json()
  }
  const remember = (days) => cache.set('health', days, { ttl: 86400 }).catch(() => {})
  return {
    async read() {
      const [cached, claude] = await Promise.all(
        ['health', 'claude'].map((key) => cache.get(key).catch(() => null))
      )
      const health = cached || (await load())
      if (!cached) await remember(health)
      return { health, claude: claude || null }
    },
    async saveHealth({ date, ...totals }) {
      const days = await load()
      if (JSON.stringify(days[date]) === JSON.stringify(totals)) return
      days[date] = totals
      const kept = Object.fromEntries(Object.entries(days).sort().slice(-60))
      await blob.put(path, JSON.stringify(kept), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: true,
      })
      await remember(kept)
    },
    // shortcut: cache only, may be evicted. The next Claude Code reply restores it. Blob writes are scarce.
    saveClaude: (usage) => cache.set('claude', usage, { ttl: 8 * 86400 }),
  }
}

// Authentication runs at Vercel's deployment boundary, as for the planner.
function handler(store) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Content-Type', 'application/json')
    const send = (code, body) => {
      res.statusCode = code
      res.end(JSON.stringify(body))
    }
    if (!['GET', 'POST'].includes(req.method)) return send(405, { error: 'Unsupported method' })
    if (
      req.headers['x-lifeos-client'] !== '1' ||
      req.headers['sec-fetch-site'] === 'cross-site' ||
      (req.headers.origin && req.headers.origin !== 'https://' + req.headers.host)
    )
      return send(403, { error: 'LifeOS request required' })
    try {
      if (req.method === 'GET') return send(200, await store.read())
      if (!/^application\/json\b/i.test(req.headers['content-type'] || ''))
        return send(403, { error: 'JSON required' })
      const health = parseHealth(req.body?.health),
        claude = parseClaude(req.body?.claude)
      if (!health && !claude) return send(400, { error: 'Invalid reading' })
      if (health) await store.saveHealth(health)
      if (claude) await store.saveClaude(claude)
      return send(200, { saved: true })
    } catch (error) {
      console.error('Signals unavailable', req.method, error.constructor.name)
      return send(503, { error: 'Readings unavailable' })
    }
  }
}
module.exports = { signalStore, handler }
