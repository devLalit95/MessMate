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

export function Spinner({ label, size, tone }) {
  return <span className="mm-spinner" data-size={size} data-tone={tone} role={label ? 'status' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
}

export function InlineLoader({ label, dots = false }) {
  return <span className="mm-inline-loader" role="status">
    {dots ? <span className="mm-dots" aria-hidden="true"><span /><span /><span /></span> : <Spinner size="sm" />}
    {label}
  </span>
}

export function LoadingButton({ loading, loadingText, disabled, type = 'button', children, ...props }) {
  return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined}>
    <span className="mm-loading-button-content">
      <span aria-hidden={Boolean(loading)}>{children}</span>
      <span className="mm-inline-loader" aria-hidden={!loading}><Spinner size="sm" tone="current" />{loadingText}</span>
    </span>
  </button>
}

export function TopProgress() {
  return <div className="mm-topprogress" role="progressbar" aria-label="Updating page"><span /></div>
}

export function PageLoader({ label = 'Setting the table…', route = false, inShell = false }) {
  return <main className="mm-pageloader" data-in-shell={inShell || undefined}>
    {route && <TopProgress />}
    <span className="mm-pageloader-brand">MessMate</span>
    <span className="mm-plate-loader" aria-hidden="true">
      <span className="mm-plate-arc" />
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3v8M3 3v5a3 3 0 006 0V3M6 11v10M17 3c-2 2-3 5-3 8h3v10" />
      </svg>
    </span>
    <span className="mm-pageloader-label" role="status">{label}</span>
  </main>
}

export function LoadingOverlay({ loading, label = 'Updating…', children }) {
  return <div className="mm-loading-wrap">
    <div aria-busy={Boolean(loading)}>{children}</div>
    {loading && <div className="mm-loading-overlay" role="status"><Spinner size="lg" />{label}</div>}
  </div>
}

export const Skeleton = ({ w = '100%', h = 14, className = '' }) => <div className={`mm-skel ${className}`} style={{ width: w, height: h }} />

export function TableSkeleton({ rows = 5, cols = 4, label = 'Loading table…' }) {
  return (
    <div className="mm-table" role="status" aria-label={label}><table aria-hidden="true"><tbody>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r}>{Array.from({ length: cols }, (_, c) => <td key={c}><Skeleton w={c === 0 ? '70%' : '50%'} /></td>)}</tr>))}
    </tbody></table></div>
  )
}
export const CardSkeleton = ({ lines = 3, label = 'Loading content…' }) => (
  <div className="mm-card grid gap-3" role="status" aria-label={label}>{Array.from({ length: lines }, (_, i) => <Skeleton key={i} w={i === 0 ? '60%' : i === lines - 1 ? '40%' : '95%'} />)}</div>
)

export function ErrorState({ title = 'Something went wrong', description = 'Check your connection and try again.', onRetry }) {
  return (
    <div className="mm-state" role="alert"><div className="mm-big">!</div><h3>{title}</h3><p>{description}</p>
      {onRetry && <button type="button" className="mm-btn" onClick={onRetry}>Retry</button>}</div>
  )
}

/** Hover/focus tooltip for icon buttons. */
export const Tip = ({ text, children }) => <span className="mm-tip" data-tip={text}>{children}</span>
