'use client'
/**
 * Corbel — Sales Analytics Dashboard, a free piece by Code and Chill.
 * https://codeandchill.store/templates/corbel?utm_source=21st&utm_medium=code
 * Adapted for LifeOS. Figures and actions come from the active planner.
 */
import { useEffect, useId, useState, type ReactNode } from 'react'
import { MotionConfig, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import {
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  LayoutGrid,
  ListChecks,
  Moon,
  NotebookPen,
  Palette,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
  Timer,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Insights } from './insights'
import { ClaudeCard, StepsCard, type Signals } from './signals'

export type CorbelPalette = 'mono' | 'pastel' | 'ocean' | 'sage'
export type CorbelTheme = 'light' | 'dark'
type Item = {
  id: string
  title: string
  done: boolean
  cat: number
  start?: string
  end?: string
  isTask?: boolean
  repeat?: number[]
}
export type DayStats = {
  date: string
  focus: number
  tasks: number
  finished: number
  habits: number
  checked: number
  minutes: number
  progress: number
  total: number
  complete: number
  hours: number[]
  categories: number[]
}
export interface CorbelDashboardProps {
  ownerName: string
  page: string
  day: string
  today: string
  year: number
  dateLabel: string
  stats: DayStats[]
  events: Item[]
  priorities: Item[]
  categories: string[]
  palette: CorbelPalette
  theme: CorbelTheme
  className?: string
  status: string
  logs: Record<string, { focus?: number }>
  signals: Signals | null
  stepGoal: number
}
export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1]
const displayTime = (t: string) =>
  (+t.slice(0, 2) % 12 || 12) + t.slice(2) + (+t.slice(0, 2) < 12 ? ' am' : ' pm')
export const duration = (n: number) =>
  n < 60 ? n + ' min' : Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + (n % 60) + 'm' : '')
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0].toUpperCase())
    .join('')

function Logo() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  )
}
export function Count({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, (v) => format(Math.round(v)))
  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    const animation = animate(mv, value, { duration: 0.85, ease: EXPO })
    return () => animation.stop()
  }, [mv, reduce, value])
  return <motion.span>{text}</motion.span>
}
export function Land({ i, children, className }: { i: number; children: ReactNode; className: string }) {
  return (
    <motion.section
      className={className}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: i * 0.055, ease: EXPO }}
    >
      {children}
    </motion.section>
  )
}

function PillTabs({ items, value, label }: { items: string[][]; value: string; label: string }) {
  const id = useId()
  return (
    <nav aria-label={label} className="cb-tabs">
      {items.map(([page, name]) => (
        <button
          type="button"
          key={page}
          data-action={'go:' + page}
          aria-current={value === page ? 'page' : undefined}
        >
          {value === page && <motion.i layoutId={id} transition={{ duration: 0.4, ease: EXPO }} />}
          <span>{name}</span>
        </button>
      ))}
    </nav>
  )
}
function Tool({
  action,
  icon: Icon,
  label,
  active = false,
  extra = '',
}: {
  action: string
  icon: LucideIcon
  label: string
  active?: boolean
  extra?: string
}) {
  return (
    <button
      type="button"
      data-action={action}
      className={cn('cb-icon', extra)}
      title={label}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
    >
      <Icon size={18} strokeWidth={1.85} />
    </button>
  )
}
function Shell({ p }: { p: CorbelDashboardProps }) {
  const { page, theme, year, ownerName } = p
  const home = page === 'Overview' || page === 'Insights'
  return (
    <>
      <div className="cb-bar">
        <button className="cb-logo" data-action="go:Overview">
          <i>
            <Logo />
          </i>
          LifeOS
        </button>
        <PillTabs
          label="Primary"
          value={home ? 'Overview' : page}
          items={[
            ['Overview', 'Today'],
            ['Tasks', 'Tasks'],
            ['Week', 'Week'],
            ['Calendar', 'Month'],
            ['Habits', 'Habits'],
            ['Journal', 'Notes'],
            ['Year', String(year)],
          ]}
        />
        <div className="cb-user">
          <button data-action="pick" aria-label="Choose date" id="time" />
          <Tool icon={Search} action="search" label="Search (Ctrl or ⌘ K)" />
          <button data-action="go:Me" className="cb-av" aria-label="My profile" title={ownerName}>
            {initialsOf(ownerName)}
          </button>
        </div>
      </div>
      <nav className="cb-dock" aria-label="Workspace and tools">
        <Tool action="go:Overview" label="Today" icon={LayoutGrid} active={home} extra="cb-mobile" />
        <Tool action="go:Tasks" label="Tasks" icon={ListChecks} active={page === 'Tasks'} extra="cb-mobile" />
        <Tool
          action="go:Week"
          label="Week"
          icon={CalendarRange}
          active={page === 'Week' || page === 'Calendar'}
          extra="cb-mobile"
        />
        <Tool
          action="go:Journal"
          label="Notes"
          icon={NotebookPen}
          active={page === 'Journal'}
          extra="cb-mobile"
        />
        <Tool action="go:Me" label="Me" icon={UserRound} active={page === 'Me'} extra="cb-mobile" />
        <Tool action="expand" label="Focus timer" icon={Timer} extra="cb-desktop" />
        <Tool action="apple" label="Apple Calendar" icon={CalendarDays} extra="cb-desktop" />
        <Tool action="settings" label="Profile and backups" icon={Settings} extra="cb-desktop" />
        <hr className="cb-desktop" />
        <Tool action="palette" label="Appearance" icon={Palette} extra="cb-desktop" />
        <Tool
          action="toggleTheme"
          label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' theme'}
          icon={theme === 'dark' ? Sun : Moon}
        />
      </nav>
    </>
  )
}
function Gauge({ stat, next }: { stat: DayStats; next?: Item }) {
  const v = useMotionValue(0),
    reduce = useReducedMotion(),
    id = useId().replace(/:/g, '')
  useEffect(() => {
    if (reduce) {
      v.set(stat.progress)
      return
    }
    const c = animate(v, stat.progress, { duration: 1.1, ease: IN_OUT })
    return () => c.stop()
  }, [stat.progress, v, reduce])
  const len = useTransform(v, (x) => x / 100)
  const kx = useTransform(v, (x) => 120 - 90 * Math.cos((x * Math.PI) / 100))
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin((x * Math.PI) / 100))
  const txt = useTransform(v, (x) => Math.round(x) + '%')
  const arc = 'M30 125 A90 90 0 0 1 210 125'
  return (
    <Land i={1} className="cb-ocean cb-gauge">
      <h2>
        Daily progress <Target size={17} />
      </h2>
      <div className="cb-meter">
        <svg viewBox="0 0 240 140" role="img" aria-label={stat.progress + '% complete'}>
          <defs>
            <linearGradient id={id}>
              <stop stopColor="var(--cb-oc-2)" />
              <stop offset="1" stopColor="var(--cb-oc-1)" />
            </linearGradient>
          </defs>
          {Array.from({ length: 31 }, (_, i) => (
            <line
              key={i}
              x1="120"
              x2="120"
              y1="21"
              y2={i % 5 ? 16 : 12}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              transform={'rotate(' + (i * 6 - 90) + ' 120 125)'}
              opacity={stat.progress > 0 && (i * 100) / 30 <= stat.progress ? 1 : 0.22}
            />
          ))}
          <path
            d={arc}
            fill="none"
            stroke="currentColor"
            opacity=".13"
            strokeWidth="15"
            strokeLinecap="round"
          />
          <motion.path
            d={arc}
            fill="none"
            stroke={'url(#' + id + ')'}
            strokeWidth="15"
            strokeLinecap="round"
            style={{ pathLength: len }}
          />
          <motion.circle cx={kx} cy={ky} r={9} fill="var(--cb-ocean)" stroke="currentColor" strokeWidth="3" />
          <motion.circle cx={kx} cy={ky} r={4} fill="currentColor" />
        </svg>
        <div>
          <motion.b>{txt}</motion.b>
          <small>
            {stat.complete} of {stat.total} done
          </small>
        </div>
      </div>
      <p className="cb-next" title="Progress counts time blocks, priorities and scheduled habits">
        {next?.start
          ? 'Next up · ' + next.title + ' at ' + displayTime(next.start)
          : 'Time blocks, priorities and habits'}
      </p>
      <button data-action="expand" className="cb-link">
        <Timer size={16} /> Open focus timer <ArrowUpRight size={16} />
      </button>
    </Land>
  )
}
function MiniGraph({ values, index, ratio }: { values: number[]; index: number; ratio: number }) {
  const max = Math.max(1, ...values)
  if (index === 2)
    return (
      <svg viewBox="0 0 46 46" width="44" height="44" aria-hidden="true">
        <circle cx="23" cy="23" r="18" stroke="currentColor" strokeWidth="5" opacity=".15" fill="none" />
        <motion.circle
          transform="rotate(-90 23 23)"
          cx="23"
          cy="23"
          r="18"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: ratio }}
          transition={{ duration: 1, ease: EXPO }}
        />
        <text x="23" y="27" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
          {Math.round(ratio * 100)}%
        </text>
      </svg>
    )
  if (index === 1) {
    const points = values.map((n, i) => [3 + i * 12, 37 - (n / max) * 32])
    const line = points.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
    return (
      <svg width="80" height="44" viewBox="0 0 80 44" aria-hidden="true">
        <path d={line + ' L75 43 L3 43Z'} fill="currentColor" opacity=".1" />
        <motion.path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1 }}
        />
        <circle cx="75" cy={points[6][1]} r="3" fill="currentColor" />
      </svg>
    )
  }
  return (
    <div className="cb-bars" aria-hidden="true">
      {values.map((n, i) => (
        <i key={i}>
          <motion.b
            initial={{ height: 0 }}
            animate={{ height: Math.max(5, (n / max) * 100) + '%' }}
            transition={{ duration: 0.65, delay: i * 0.04, ease: EXPO }}
          />
        </i>
      ))}
    </div>
  )
}
function Metrics({ stats }: { stats: DayStats[] }) {
  const s = stats[6]
  const tiles: [string, LucideIcon, 'finished' | 'minutes' | 'checked' | 'focus', string, string, string][] =
    [
      ['Tasks completed', CircleCheck, 'finished', ' / ' + s.tasks, 'View tasks', 'go:Tasks'],
      ['Time blocked', CalendarRange, 'minutes', '', 'View week', 'go:Week'],
      ['Habits logged', Zap, 'checked', ' / ' + s.habits, 'View habits', 'go:Habits'],
      ['Focus time', Timer, 'focus', '', 'Focus timer', 'expand'],
    ]
  return (
    <section className="cb-metrics" aria-label="Daily totals">
      {tiles.map(([label, Icon, key, suffix, more, action], i) => (
        <motion.button
          key={label}
          data-action={action}
          className={'cb-tile cb-tile-' + i}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.25 }}
        >
          <span>
            <Icon size={16} />
            {label}
          </span>
          <div>
            <strong>
              <Count value={s[key]} format={suffix ? String : duration} />
              {suffix && <small>{suffix}</small>}
            </strong>
            <div className="cb-mini" title="Last seven days">
              <MiniGraph index={i} values={stats.map((d) => d[key])} ratio={s.checked / (s.habits || 1)} />
            </div>
          </div>
          <span>
            {more} <ArrowUpRight size={14} />
          </span>
        </motion.button>
      ))}
    </section>
  )
}
function ItemRow({ item, priority = false }: { item: Item; priority?: boolean }) {
  const task = priority || item.isTask
  return (
    <div className={cn('cb-item', item.done && 'is-done')}>
      <button
        className="cb-check"
        data-action={(task ? 'check:' : 'event:') + item.id}
        aria-label={(item.done ? 'Reopen ' : 'Complete ') + item.title}
        aria-pressed={item.done}
      >
        {item.done && <Check size={14} />}
      </button>
      <button className="cb-entry" data-action={'edit:' + (task ? 'task:' : 'event:') + item.id}>
        <span>{item.title}</span>
        {item.start && (
          <small>
            {displayTime(item.start)}
            {!priority && item.end && ' – ' + displayTime(item.end)}
            {item.repeat ? ' · Repeats' : ''}
          </small>
        )}
      </button>
    </div>
  )
}
function Planner({ p }: { p: CorbelDashboardProps }) {
  return (
    <div className="cb-schedule">
      <Gauge stat={p.stats[6]} next={p.events.find((e) => !e.done)} />
      <Land i={2} className="cb-pane cb-plan">
        <h2>
          {p.day === p.today ? 'Today’s schedule' : 'Schedule'}{' '}
          <Tool action="new:event" label="Add event" icon={Plus} />
        </h2>
        <div className="cb-agenda">
          {p.events.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
          {!p.events.length && (
            <div className="cb-open-day">
              {['Morning', 'Afternoon', 'Evening'].map((part, i) => (
                <button key={part} data-action={'slot:' + p.day + ':' + (9 + i * 4)}>
                  <time>{['9 am', '1 pm', '5 pm'][i]}</time>
                  <i />
                  {part}
                  <Plus size={15} />
                </button>
              ))}
            </div>
          )}
        </div>
        <input
          id="quick"
          aria-label="Add to plan"
          maxLength={150}
          enterKeyHint="done"
          placeholder="Add a block, e.g. Read at 7pm"
        />
      </Land>
      <Land i={3} className="cb-pane cb-priorities">
        <h2>
          Top 3 <Tool action="priorities" label="Choose priorities" icon={ListChecks} />
        </h2>
        {p.priorities.map((item) => (
          <ItemRow key={item.id} item={item} priority />
        ))}
        {Array.from({ length: 3 - p.priorities.length }, (_, i) => (
          <button className="cb-slot" key={i} data-action="newPriority">
            <Plus size={16} />
            Add priority {p.priorities.length + i + 1}
          </button>
        ))}
        <button className="cb-link" data-action="priorities">
          Choose from tasks <ArrowUpRight size={15} />
        </button>
      </Land>
    </div>
  )
}
export default function CorbelDashboard(p: CorbelDashboardProps) {
  const home = p.page === 'Overview' || p.page === 'Insights'
  const hr = new Date().getHours()
  const date = new Date(p.day + 'T12:00:00')
  const year = date.getFullYear()
  const nextYear = year + 1
  const left = Math.round((new Date(nextYear, 0, 1, 12).getTime() - date.getTime()) / 86400000)
  const daysInMonth = new Date(year, date.getMonth() + 1, 0).getDate()
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'
  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('cb w-full min-w-0', p.className)} data-palette={p.palette} data-theme={p.theme}>
        <Shell p={p} />
        {home && (
          <>
            <div className="cb-heading">
              <motion.h1 key={p.page} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
                {p.page === 'Insights'
                  ? 'Activity insights'
                  : p.day === p.today
                    ? greeting + ', ' + p.ownerName
                    : p.dateLabel}
              </motion.h1>
              <button className="cb-live" data-action="settings" title={p.status}>
                <i />
                <span id="storageState">{p.status}</span>
              </button>
            </div>
            <div className="cb-month-progress" title={left + ' days to ' + nextYear}>
              <span>
                {date.toLocaleDateString('en', { month: 'long' })} · {date.getDate()} of {daysInMonth} days
              </span>
              <progress value={date.getDate()} max={daysInMonth} aria-label="Month progress" />
              <span>
                {left} {left === 1 ? 'day' : 'days'} to {nextYear}
              </span>
            </div>
            <div className="cb-toolbar">
              <PillTabs
                label="Dashboard view"
                value={p.page}
                items={[
                  ['Overview', 'Overview'],
                  ['Insights', 'Insights'],
                ]}
              />
              <div className="datetext">
                <Tool action="step:-1" label="Previous day" icon={ChevronLeft} />
                <button data-action="pick">
                  <CalendarDays size={15} />
                  {p.dateLabel}
                </button>
                <Tool action="step:1" label="Next day" icon={ChevronRight} />
                {p.day !== p.today && <button data-action="today">Today</button>}
              </div>
              <div className="flex items-center gap-2">
                <button className="cb-btn" data-action={p.page === 'Insights' ? 'export' : 'capture'}>
                  {p.page === 'Insights' ? (
                    <>
                      <Download size={16} />
                      Backup
                    </>
                  ) : (
                    <>
                      <NotebookPen size={16} />
                      Quick capture
                    </>
                  )}
                </button>
                <button className="cb-btn cb-ink" data-action="new:task">
                  <Plus size={17} />
                  Add task
                </button>
              </div>
            </div>
            <Metrics stats={p.stats} />
            {p.page === 'Overview' ? (
              <>
                <div className="cb-signals">
                  <StepsCard health={p.signals?.health[p.day]} goal={p.stepGoal} />
                  <ClaudeCard usage={p.signals?.claude} />
                </div>
                <Planner p={p} />
              </>
            ) : (
              <Insights {...p} />
            )}
          </>
        )}
      </div>
    </MotionConfig>
  )
}
