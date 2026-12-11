// One place that decides which colour every status gets, across all modules.
const TONES = {
  // bills
  paid: 'success', partially_paid: 'warning', unpaid: 'neutral', overdue: 'danger',
  // leave / guest meals
  approved: 'success', pending: 'warning', rejected: 'danger', cancelled: 'neutral',
  // complaints
  submitted: 'info', under_review: 'info', in_progress: 'warning', resolved: 'success', closed: 'neutral',
  // residents / accounts / polls / menus
  active: 'success', inactive: 'neutral', pending_approval: 'warning', published: 'success', draft: 'neutral',
  // attendance
  present: 'success', absent: 'danger', on_leave: 'info',
}
const key = (s) => String(s).trim().toLowerCase().replace(/[\s-]+/g, '_')
const pretty = (s) => key(s).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

export default function StatusBadge({ status, tone, label }) {
  const t = tone || TONES[key(status)] || 'neutral'
  return <span className="mm-pill" data-tone={t}>{label || pretty(status)}</span>
}
