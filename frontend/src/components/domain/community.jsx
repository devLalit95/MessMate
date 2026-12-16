import { useId, useState } from 'react'
import { addDays, format, getDay, isSameDay, startOfMonth, isWithinInterval } from 'date-fns'
import { Star } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import { Avatar, InfoRow, Tag } from '../common/data'

export function StarRating({ value = 0, onChange, readOnly, size = 26, label = 'Rating' }) {
  const name = useId()
  return (
    <div className="mm-stars" role={readOnly ? 'img' : 'radiogroup'} aria-label={readOnly ? `${label}: ${value} of 5` : label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = <Star size={size} fill={n <= value ? 'currentColor' : 'none'} aria-hidden="true" />
        return readOnly ? <span key={n} data-on={n <= value}>{star}</span> : (
          <label key={n} data-on={n <= value}>
            <input className="sr-only" type="radio" name={name} value={n} checked={n === value}
              aria-label={`${n} star${n > 1 ? 's' : ''}`} onChange={() => onChange?.(n)} />
            {star}
          </label>
        )
      })}
    </div>
  )
}

/**
 * poll: { question, closesLabel, options: [{ id, label, votes }], myVoteId, canChange, closed }
 * Results are hidden until the resident has voted (or the poll is closed). Server enforces one vote per resident.
 */
export function PollCard({ poll, onVote, busy }) {
  const show = poll.myVoteId != null || poll.closed
  const total = poll.options.reduce((a, o) => a + o.votes, 0) || 1
  return (
    <div className="mm-card">
      <h3 className="font-serif text-lg font-semibold mb-3">{poll.question}</h3>
      {poll.options.map((o) => (
        <button key={o.id} type="button" className="mm-poll-opt" aria-pressed={poll.myVoteId === o.id}
          disabled={busy || poll.closed || (poll.myVoteId != null && !poll.canChange)} onClick={() => onVote(o.id)}>
          {show && <i className="mm-poll-fill" style={{ width: `${(o.votes / total) * 100}%` }} />}
          <span>{o.label}{show && <b className="mm-num">{o.votes}</b>}</span>
        </button>))}
      <p className="mm-hint">{poll.closed ? 'Poll closed' : `Closes ${poll.closesLabel}`}{!show && ' · results show after you vote'}</p>
    </div>
  )
}

/** tone: 'warning' (notice) | 'info' | 'danger' | 'success' */
export const AnnouncementCard = ({ title, body, meta, tag, tone = 'warning' }) => (
  <article className="mm-ann" style={{ '--tone': `var(--mm-${tone})` }}>
    <div className="flex items-start justify-between gap-2"><h3>{title}</h3>{tag && <Tag tone={tone}>{tag}</Tag>}</div>
    <p>{body}</p>{meta && <span className="mm-label">{meta}</span>}
  </article>
)

const PRIO = { low: 'neutral', medium: 'warning', high: 'danger', urgent: 'danger' }
export const PriorityBadge = ({ level }) => (
  <span className="mm-pill" data-tone={PRIO[String(level).toLowerCase()] || 'neutral'}
    style={String(level).toLowerCase() === 'urgent' ? { background: 'var(--mm-danger)', color: 'var(--mm-card)' } : undefined}>
    {String(level).replace(/^\w/, (c) => c.toUpperCase())}</span>
)

/** complaint: { category, priority, title, description, images: [url], roomLabel, dateLabel, status } */
export const ComplaintCard = ({ complaint: c, actions }) => (
  <div className="mm-card mm-complaint">
    <div className="mm-complaint-head"><Tag tone="info">{c.category}</Tag>{c.priority && <PriorityBadge level={c.priority} />}</div>
    <b>{c.title}</b>
    {c.description && <p className="text-sm text-muted-foreground">{c.description}</p>}
    {c.images?.length > 0 && <div className="mm-thumbs">{c.images.map((u) => <div key={u} className="mm-thumb"><img src={u} alt="Complaint attachment" /></div>)}</div>}
    <div className="mm-complaint-foot"><span>{[c.roomLabel, c.dateLabel].filter(Boolean).join(' · ')}</span><span className="flex items-center gap-2">{actions}<StatusBadge status={c.status} /></span></div>
  </div>
)

/** leave: { name, roomLabel, fromLabel, toLabel, days, reason, status } */
export function LeaveRequestCard({ leave: l, onApprove, onReject, busy }) {
  return (
    <div className="mm-card">
      <div className="flex items-center gap-3"><Avatar name={l.name} /><div className="mm-grow"><b>{l.name}</b><div className="mm-hint">{l.roomLabel}</div></div><Tag tone="info">{l.days} day{l.days > 1 ? 's' : ''}</Tag></div>
      <div className="mt-3"><InfoRow label="Dates">{l.fromLabel} – {l.toLabel}</InfoRow><InfoRow label="Reason">{l.reason}</InfoRow></div>
      <div className="flex justify-end gap-2 mt-3">
        {l.status === 'pending' ? (<>
          <button type="button" className="mm-btn mm-btn-sm mm-btn-danger" disabled={busy} onClick={onReject}>Reject</button>
          <button type="button" className="mm-btn mm-btn-sm mm-btn-primary" disabled={busy} onClick={onApprove}>Approve</button></>)
          : <StatusBadge status={l.status} />}
      </div>
    </div>
  )
}

/** Display-only range picture. month, start, end: Date */
export function LeaveRangeCalendar({ month, start, end }) {
  const first = startOfMonth(month), lead = (getDay(first) + 6) % 7
  const days = Array.from({ length: 35 }, (_, i) => addDays(first, i - lead))
  const r = (d) => {
    if (!start || !end || !isWithinInterval(d, { start, end })) return undefined
    return isSameDay(start, end) ? 'single' : isSameDay(d, start) ? 'start' : isSameDay(d, end) ? 'end' : 'mid'
  }
  return (
    <div className="mm-rcal">
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <b key={i}>{d}</b>)}
      {days.map((d) => <div key={d.toISOString()} data-r={r(d)} style={d.getMonth() !== month.getMonth() ? { opacity: .4 } : undefined}>{format(d, 'd')}</div>)}
    </div>
  )
}

export function FeedbackForm({ question = 'How was it?', onSubmit, loading }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (rating) onSubmit({ rating, comment: comment.trim() }) }}>
      <StarRating value={rating} onChange={setRating} label={question} />
      <div className="mm-field"><label htmlFor="mm-fb">{question}</label>
        <textarea id="mm-fb" className="mm-input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional comments" /></div>
      <button type="submit" className="mm-btn mm-btn-primary" disabled={!rating || loading}>{loading ? 'Sending…' : 'Submit feedback'}</button>
    </form>
  )
}
