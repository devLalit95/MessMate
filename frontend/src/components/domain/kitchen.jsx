import { useEffect, useState } from 'react'
import { addDays, format, getDay, getDaysInMonth, startOfMonth, isSameDay } from 'date-fns'
import { Clock, X } from 'lucide-react'
import { Input } from '../common/forms'

const MEAL_TONE = { breakfast: 'success', lunch: 'warning', dinner: 'info' }
export const MealTypeBadge = ({ kind }) => (
  <span className="mm-pill" data-tone={MEAL_TONE[String(kind).toLowerCase()] || 'neutral'}>{kind}</span>
)

/** days: [{ date: Date, breakfast, lunch, dinner }]  (strings; empty = no menu) */
export function WeeklyMenuGrid({ days, today = new Date() }) {
  return (
    <div className="mm-table">
      <table style={{ minWidth: 620 }}>
        <thead><tr><th>Day</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th></tr></thead>
        <tbody>
          {days.map((d) => {
            const isToday = isSameDay(d.date, today)
            return (
              <tr key={d.date.toISOString()} className={isToday ? 'mm-today' : undefined}>
                <td className="mm-day-cell">{format(d.date, 'EEE d')}{isToday && <span className="mm-today-flag">Today</span>}</td>
                <td>{d.breakfast || '—'}</td><td>{d.lunch || '—'}</td><td>{d.dinner || '—'}</td>
              </tr>)
          })}
        </tbody>
      </table>
    </div>
  )
}

/** month: Date. records: { 'yyyy-MM-dd': { breakfast?, lunch?, dinner? } } each 'present' | 'absent' | 'leave' */
export function AttendanceCalendar({ month, records = {}, today = new Date() }) {
  const first = startOfMonth(month)
  const lead = (getDay(first) + 6) % 7 // Monday first
  const cells = Array.from({ length: getDaysInMonth(month) }, (_, i) => addDays(first, i))
  return (
    <div>
      <div className="mm-cal">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="mm-cal-h">{d}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
        {cells.map((d) => {
          const r = records[format(d, 'yyyy-MM-dd')] || {}
          const future = d > today && !isSameDay(d, today)
          return (
            <div key={d.getDate()} className="mm-cal-cell" data-off={future} data-today={isSameDay(d, today)}>
              {d.getDate()}
              <span className="mm-cal-dots" aria-label={`Breakfast ${r.breakfast || 'none'}, lunch ${r.lunch || 'none'}, dinner ${r.dinner || 'none'}`}>
                {['breakfast', 'lunch', 'dinner'].map((m) => <s key={m} data-s={future ? undefined : r[m]} />)}</span>
            </div>)
        })}
      </div>
      <div className="mm-legend">
        <span><s style={{ background: 'var(--mm-success)' }} />Attended</span><span><s style={{ background: 'var(--mm-danger)' }} />Missed</span>
        <span><s style={{ background: 'var(--mm-info)' }} />On leave</span><span>dots = breakfast / lunch / dinner</span>
      </div>
    </div>
  )
}

/** meals: [{ key, label, on, locked }]  onToggle(key, nextOn) */
export function AttendanceToggle({ meals, onToggle, busyKey }) {
  return (
    <div className="mm-chips" role="group" aria-label="Meal attendance">
      {meals.map((m) => (
        <button key={m.key} type="button" className="mm-chip-btn" aria-pressed={m.on} disabled={m.locked || busyKey === m.key}
          title={m.locked ? 'Cutoff has passed' : undefined} onClick={() => onToggle(m.key, !m.on)}>{m.label}{m.on ? ' ✓' : ''}</button>
      ))}
    </div>
  )
}

const left = (deadline) => new Date(deadline).getTime() - Date.now()
/** deadline: Date | ISO string. Display only; the server enforces the cutoff. */
export function CutoffCountdown({ deadline, prefix = 'closes in' }) {
  const [ms, setMs] = useState(() => left(deadline))
  useEffect(() => { const initial = setTimeout(() => setMs(left(deadline)), 0); const t = setInterval(() => setMs(left(deadline)), 30000); return () => { clearTimeout(initial); clearInterval(t) } }, [deadline])
  if (ms <= 0) return <span className="mm-cd" data-state="closed"><Clock size={14} aria-hidden />Closed</span>
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60)
  return <span className="mm-cd"><Clock size={14} aria-hidden />{prefix} {h > 0 ? `${h}h ` : ''}{m % 60}m</span>
}

/** meals: [{ label, residents, guests }]  (counts from the API; guests are separate) */
export const ExpectedMealsCard = ({ meals, note = 'Residents on approved leave are excluded.' }) => (
  <div className="mm-card">
    <h3 className="font-serif text-lg font-semibold mb-3">Expected meals</h3>
    <div className="mm-exp">{meals.map((m) => <div key={m.label}><b>{m.residents}</b>{m.label}<small>{m.guests ? `+${m.guests} guests` : 'no guests'}</small></div>)}</div>
    {note && <p className="mm-hint mt-3">{note}</p>}
  </div>
)

/** Counts only. Show prices using strings from the API (unitLabel / totalLabel). */
export function GuestMealCounter({ value, onChange, min = 0, max = 10, unitLabel, totalLabel }) {
  return (
    <div className="grid gap-2">
      <div className="mm-counter">
        <button type="button" aria-label="Fewer guests" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <b aria-live="polite">{value}</b>
        <button type="button" aria-label="More guests" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
      {(unitLabel || totalLabel) && <span className="mm-hint">{unitLabel}{totalLabel && <> · total <b className="mm-num">{totalLabel}</b></>}</span>}
    </div>
  )
}

/** One meal of one day. items: string[]  onChange(items) */
export function MenuEditor({ title, timeLabel, items, onChange, status }) {
  const [draft, setDraft] = useState('')
  const add = () => { const v = draft.trim(); if (v && !items.includes(v)) onChange([...items, v]); setDraft('') }
  return (
    <div className="mm-mrow">
      <div className="flex items-center justify-between gap-2"><b>{title}</b><span className="mm-hint">{timeLabel}</span>{status}</div>
      <div className="mm-chips mt-2">{items.map((i) => (
        <span key={i} className="mm-ichip">{i}<button type="button" aria-label={`Remove ${i}`} onClick={() => onChange(items.filter((x) => x !== i))}><X size={14} /></button></span>))}</div>
      <div className="mt-2" style={{ maxWidth: 280 }}>
        <Input value={draft} placeholder="Add item, press Enter" onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} aria-label={`Add item to ${title}`} />
      </div>
    </div>
  )
}
