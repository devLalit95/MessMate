import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

const ICONS = { success: CheckCircle2, warning: AlertTriangle, danger: XCircle, info: Info, neutral: Info }

export function AlertBanner({ tone = 'info', title, children, action }) {
  const Icon = ICONS[tone] || Info
  return (
    <div className="mm-alert" data-tone={tone} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={20} aria-hidden />
      <div className="mm-grow">{title && <b>{title}</b>}{children}</div>
      {action}
    </div>
  )
}

export const Spinner = ({ label = 'Loading' }) => <span className="mm-spin" role="status" aria-label={label} />
export const Skeleton = ({ w = '100%', h = 14, className = '' }) => <div className={`mm-skel ${className}`} style={{ width: w, height: h }} />

export function TableSkeleton({ rows = 5, cols = 4 }) {
  return (
    <div className="mm-table" aria-busy="true"><table><tbody>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r}>{Array.from({ length: cols }, (_, c) => <td key={c}><Skeleton w={c === 0 ? '70%' : '50%'} /></td>)}</tr>))}
    </tbody></table></div>
  )
}
export const CardSkeleton = ({ lines = 3 }) => (
  <div className="mm-card grid gap-3" aria-busy="true">{Array.from({ length: lines }, (_, i) => <Skeleton key={i} w={i === 0 ? '60%' : i === lines - 1 ? '40%' : '95%'} />)}</div>
)

export function ErrorState({ title = 'Something went wrong', description = 'Check your connection and try again.', onRetry }) {
  return (
    <div className="mm-state" role="alert"><div className="mm-big">!</div><h3>{title}</h3><p>{description}</p>
      {onRetry && <button type="button" className="mm-btn" onClick={onRetry}>Retry</button>}</div>
  )
}

/** Hover/focus tooltip for icon buttons. */
export const Tip = ({ text, children }) => <span className="mm-tip" data-tip={text}>{children}</span>
