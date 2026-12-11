import { Check } from 'lucide-react'

const TONE = { breakfast: 'success', lunch: 'warning', dinner: 'info' }

export default function MealTicket({ kind, time, items = [], attending, cutoffLabel, locked, loading, onToggle }) {
  return (
    <div className="mm-ticket" data-tone={TONE[kind.toLowerCase()] || 'neutral'}>
      <div className="mm-ticket-main">
        <div className="mm-ticket-kind">{kind}</div>
        <div className="mm-ticket-time">{time}</div>
        <ul className="mm-ticket-items">{items.map((i) => <li key={i}>{i}</li>)}</ul>
      </div>
      <div className="mm-ticket-stub">
        <button type="button" className="mm-chip" aria-pressed={attending} disabled={locked || loading} onClick={onToggle}>
          {attending ? (<><Check size={12} className="inline -mt-0.5" /> I’m eating</>) : 'Mark meal'}
        </button>
        <span className="mm-cutoff">{locked ? 'Closed' : cutoffLabel}</span>
      </div>
    </div>
  )
}
