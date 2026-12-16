// Semantic status mapping across all MessMate modules.
const TONES = {
  // bills
  paid: 'success',
  partially_paid: 'warning',
  unpaid: 'warning',
  due: 'warning',
  overdue: 'danger',
  // leave / guest meals
  approved: 'success',
  pending: 'warning',
  rejected: 'danger',
  cancelled: 'neutral',
  // complaints
  submitted: 'info',
  under_review: 'info',
  in_progress: 'warning',
  resolved: 'success',
  closed: 'neutral',
  // residents / accounts / polls / menus
  active: 'success',
  open: 'success',
  upcoming: 'info',
  inactive: 'neutral',
  pending_approval: 'warning',
  published: 'success',
  draft: 'neutral',
  // attendance
  present: 'success',
  marked: 'success',
  absent: 'danger',
  on_leave: 'info',
  // notifications
  unread: 'info',
  read: 'neutral',
}

const LABELS = {
  present: 'Marked',
  partially_paid: 'Partially paid',
  pending_approval: 'Pending approval',
  under_review: 'Under review',
  in_progress: 'In progress',
  on_leave: 'On leave',
}

const key = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
const pretty = (s) => {
  const k = key(s)
  if (LABELS[k]) return LABELS[k]
  return k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export default function StatusBadge({ status, tone, label }) {
  const k = key(status)
  const t = tone || TONES[k] || 'neutral'
  return (
    <span className="mm-pill" data-tone={t}>
      {label || pretty(status)}
    </span>
  )
}
