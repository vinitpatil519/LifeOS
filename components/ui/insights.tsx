import { useState } from 'react'
import { motion } from 'motion/react'
import { duration, type CorbelDashboardProps } from './corbel-sales-dashboard'

export function Insights({ day, stats, categories, logs }: CorbelDashboardProps) {
  const [offset, setOffset] = useState(0)
  const [index, setIndex] = useState(+day.slice(5, 7) - 1)
  const [selected, setSelected] = useState(-1)
  const year = Number(day.slice(0, 4)) - offset
  const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const totals = labels.map(() => 0)
  for (const [date, log] of Object.entries(logs)) {
    if (+date.slice(0, 4) === year) totals[+date.slice(5, 7) - 1] += log.focus ?? 0
  }
  const max = Math.max(...totals, 60)
  const split = categories.map((_, i) => stats.reduce((sum, s) => sum + s.categories[i], 0))
  const total = split.reduce((a, b) => a + b, 0)
  const heat = stats.flatMap((d) => d.hours),
    peak = Math.max(...heat, 1)
  let cursor = 0
  return (
    <div className="cb-insights">
      <section className="cb-pane cb-months">
        <h2>
          Focus time{' '}
          <select aria-label="Focus year" value={offset} onChange={(e) => setOffset(+e.target.value)}>
            {[0, 1].map((n) => (
              <option value={n} key={n}>
                {Number(day.slice(0, 4)) - n}
              </option>
            ))}
          </select>
        </h2>
        <p aria-live="polite">
          {labels[index]} {year} · {duration(totals[index])}
        </p>
        <div className="cb-plot">
          {labels.map((m, i) => (
            <button
              key={m}
              aria-pressed={index === i}
              aria-label={m + ' ' + duration(totals[i])}
              onMouseEnter={() => setIndex(i)}
              onFocus={() => setIndex(i)}
              onClick={() => setIndex(i)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  ;(
                    e.currentTarget.parentElement!.children[
                      (i + (e.key === 'ArrowRight' ? 1 : 11)) % 12
                    ] as HTMLElement
                  ).focus()
                }
              }}
            >
              <motion.i
                animate={{ height: Math.max(3, (totals[i] / max) * 94) + '%' }}
                transition={{ duration: 0.45 }}
              />
              {m}
            </button>
          ))}
        </div>
      </section>
      <section className="cb-pane">
        <h2>Time by category</h2>
        <p>Last 7 days · {duration(total)}</p>
        <div className="cb-split">
          <div>
            {categories.map((c, i) => (
              <button
                key={c}
                aria-pressed={selected === i}
                onClick={() => setSelected(i === selected ? -1 : i)}
              >
                <i style={{ background: 'var(--c' + i + ')' }} />
                {c}
                <strong>{duration(split[i])}</strong>
              </button>
            ))}
          </div>
          <div className="cb-donut">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="48" fill="none" stroke="var(--line)" strokeWidth="16" />
              {split.map((v, i) => {
                const start = cursor
                cursor += v / (total || 1)
                return (
                  <motion.circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke={'var(--c' + i + ')'}
                    strokeWidth="16"
                    transform="rotate(-90 60 60)"
                    initial={{ pathLength: 0 }}
                    animate={{
                      pathLength: Math.max(0, cursor - start - 0.006),
                      pathOffset: start,
                      opacity: selected < 0 || selected === i ? 1 : 0.2,
                    }}
                  />
                )
              })}
            </svg>
            <b>{duration(selected < 0 ? total : split[selected])}</b>
          </div>
        </div>
      </section>
      <section className="cb-pane cb-heat">
        <h2>Scheduled blocks</h2>
        <p>By start time over the last 7 days</p>
        <div>
          <span />
          {stats.map((s) => (
            <span key={s.date}>
              {new Date(s.date + 'T12:00').toLocaleDateString('en', { weekday: 'short' })}
            </span>
          ))}
          {['12–8 am', '8 am–12', '12–4 pm', '4 pm–12'].map((label, i) => (
            <div key={label} className="contents">
              <span>{label}</span>
              {stats.map((s) => (
                <button
                  key={s.date}
                  title={s.date + ' · ' + s.hours[i] + ' blocks'}
                  data-action={'openDay:' + s.date}
                  style={{
                    background:
                      'color-mix(in srgb,var(--accent) ' + (7 + (93 * s.hours[i]) / peak) + '%,var(--panel))',
                    color: s.hours[i] > peak * 0.6 ? 'var(--accentInk)' : 'var(--text)',
                  }}
                >
                  {s.hours[i]}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
