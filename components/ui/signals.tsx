import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, Footprints, Sparkles } from 'lucide-react'
import { Count, EXPO, Land, duration } from './corbel-sales-dashboard'

type Limit = { used: number; resets: number }
export type Signals = {
  health: Record<string, { steps: number; kcal: number; km: number }>
  claude: { five_hour?: Limit; seven_day?: Limit } | null
}
const grouped = (n: number) => n.toLocaleString('en-US')

export function StepsCard({ health, goal }: { health?: Signals['health'][string]; goal: number }) {
  const { steps = 0, kcal = 0, km = 0 } = health || {}
  const ratio = Math.min(1, steps / goal)
  const percent = Math.floor((steps / goal) * 100)
  const rows: [string, number, (n: number) => string, string][] = [
    ['Move', kcal, grouped, 'kcal'],
    ['Steps', steps, grouped, ''],
    // Count animates whole numbers, so distance travels in hundredths.
    ['Distance', km * 100, (n) => (n / 100).toFixed(2), 'km'],
  ]
  return (
    <Land i={4} className="cb-pane cb-steps">
      <h2>
        Steps <Footprints size={17} />
      </h2>
      <div className="cb-activity">
        <div className="cb-ring">
          <svg viewBox="0 0 120 120" role="img" aria-label={percent + '% of ' + grouped(goal) + ' steps'}>
            <circle cx="60" cy="60" r="49" fill="none" stroke="currentColor" strokeWidth="17" opacity=".13" />
            {ratio > 0 && (
              <motion.circle
                cx="60"
                cy="60"
                r="49"
                transform="rotate(-90 60 60)"
                fill="none"
                stroke="var(--c0)"
                strokeWidth="17"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: ratio }}
                transition={{ duration: 1.1, ease: EXPO }}
              />
            )}
          </svg>
          <b>{health ? percent + '%' : '–'}</b>
        </div>
        <dl>
          {rows.map(([label, value, format, unit]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {health ? <Count value={value} format={format} /> : '–'}
                {unit && <small>{unit}</small>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <button data-action={health ? 'targets' : 'healthSetup'} className="cb-link">
        {health ? 'Goal ' + grouped(goal) + ' steps' : 'No reading · Set up Apple Health'}{' '}
        <ArrowUpRight size={15} />
      </button>
    </Land>
  )
}

export function resetLabel(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  if (minutes < 1440) return 'Resets in ' + duration(minutes)
  const hours = Math.floor(minutes / 60)
  return 'Resets in ' + Math.floor(hours / 24) + 'd' + (hours % 24 ? ' ' + (hours % 24) + 'h' : '')
}
export function ClaudeCard({ usage }: { usage?: Signals['claude'] }) {
  const [now, setNow] = useState(() => Date.now() / 1000)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), 30000)
    return () => clearInterval(timer)
  }, [])
  const limits: [string, Limit | undefined][] = [
    ['5-hour limit', usage?.five_hour],
    ['Weekly limit', usage?.seven_day],
  ]
  return (
    <Land i={5} className="cb-pane cb-claude">
      <h2>
        Claude usage <Sparkles size={17} />
      </h2>
      <div className="cb-limits">
        {limits.map(([label, limit]) => {
          const reset = !!limit && limit.resets <= now
          const left = !limit ? 0 : reset ? 100 : 100 - limit.used
          return (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {limit ? <Count value={left} format={(n) => n + '%'} /> : '–'}
                {limit && <small> left</small>}
              </strong>
              <progress value={left} max={100} aria-label={label + ' remaining'} />
              <small>
                {!limit ? 'No reading yet' : reset ? 'Window reset' : resetLabel(limit.resets - now)}
              </small>
            </div>
          )
        })}
      </div>
      <button data-action="claudeSetup" className="cb-link">
        {usage ? 'Updates while you use Claude Code' : 'Set up Claude usage'} <ArrowUpRight size={15} />
      </button>
    </Land>
  )
}
