// Forward the rate limits that Claude Code passes to its status line to LifeOS.
// Reads status line JSON on stdin. Needs .data/signals.json: {"url":"https://…","bypass":"…"}.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export function merge(last, limits) {
  const next = { ...last }
  for (const name of ['five_hour', 'seven_day']) {
    const { used_percentage: used, resets_at: resets } = limits?.[name] || {}
    if (typeof used !== 'number' || typeof resets !== 'number') continue
    const old = last[name]
    // An idle session can repeat an older figure. Usage only falls when a new window starts.
    if (old && (resets < old.resets - 60 || (resets <= old.resets + 60 && used <= old.used))) continue
    next[name] = { used: Math.min(100, Math.round(used)), resets: Math.round(resets) }
  }
  return next
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = (name) => fileURLToPath(new URL('../.data/' + name, import.meta.url))
  const json = (name) => {
    try {
      return JSON.parse(readFileSync(file(name), 'utf8'))
    } catch {
      return null
    }
  }
  const config = json('signals.json')
  if (config) {
    const last = json('claude-usage.json') || {}
    const next = merge(last, JSON.parse(readFileSync(0, 'utf8')).rate_limits)
    if (JSON.stringify(next) !== JSON.stringify(last)) {
      const response = await fetch(config.url + '/api/signals', {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          'X-LifeOS-Client': '1',
          'x-vercel-protection-bypass': config.bypass,
        },
        body: JSON.stringify({ claude: next }),
        signal: AbortSignal.timeout(10000),
      })
      // Remember only what LifeOS accepted, so a failed push retries.
      if (!response.ok) throw Error('LifeOS returned ' + response.status)
      writeFileSync(file('claude-usage.json'), JSON.stringify(next), { mode: 0o600 })
    }
  }
}
