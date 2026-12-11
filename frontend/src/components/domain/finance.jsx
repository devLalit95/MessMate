import { Banknote, Download, Landmark, Smartphone } from 'lucide-react'
import Money from '../common/Money'
import StatusBadge from '../common/StatusBadge'
import { RadioCards } from '../common/forms'
import { ListRow, Tag } from '../common/data'

const METHODS = [
  { value: 'cash', label: 'Cash', icon: <Banknote size={18} aria-hidden /> },
  { value: 'upi', label: 'UPI', icon: <Smartphone size={18} aria-hidden /> },
  { value: 'bank_transfer', label: 'Bank', icon: <Landmark size={18} aria-hidden /> },
]
export const PaymentMethodSelect = ({ value, onChange }) => <RadioCards name="payment-method" value={value} onChange={onChange} options={METHODS} />
// eslint-disable-next-line react-refresh/only-export-components
export const methodLabel = (v) => METHODS.find((m) => m.value === v)?.label || v

export const ReceiptButton = ({ onClick, loading, label = 'Receipt' }) => (
  <button type="button" className="mm-btn mm-btn-sm" onClick={onClick} disabled={loading}><Download size={14} aria-hidden />{loading ? '…' : label}</button>
)

/** payments: [{ id, dateLabel, methodLabel, note, amount, reversed?, onReceipt? }]  amount = decimal string */
export function PaymentHistoryList({ payments, emptyText = 'No payments yet.' }) {
  if (!payments.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>
  return (
    <div>{payments.map((p) => (
      <ListRow key={p.id} title={<span style={p.reversed ? { color: 'var(--mm-danger-ink)' } : undefined}>{p.dateLabel}{p.reversed ? ' · Reversal' : ''}</span>}
        subtitle={[p.methodLabel, p.note].filter(Boolean).join(' · ')}
        right={<><b className="mm-num" style={p.reversed ? { color: 'var(--mm-danger-ink)' } : undefined}>{p.reversed ? '− ' : ''}<Money value={p.amount} /></b>
          {p.onReceipt && !p.reversed && <ReceiptButton onClick={p.onReceipt} />}</>} />))}</div>
  )
}

/** amount, dueLabel: strings from the API. overdue: boolean from the API. */
export const DueBanner = ({ amount, dueLabel, overdue, onView, actionLabel = 'View bill' }) => (
  <div className="mm-due" data-overdue={!!overdue} role="status">
    <span><b><Money value={amount} /></b> {overdue ? `overdue (${dueLabel})` : `due ${dueLabel}`}</span>
    {onView && <button type="button" className="mm-btn mm-btn-sm mm-btn-primary" onClick={onView}>{actionLabel}</button>}
  </div>
)

const CAT_TONE = { grocery: 'warning', vegetables: 'success', dairy: 'info', 'gas/fuel': 'danger', gas: 'danger', electricity: 'neutral', water: 'info', maintenance: 'neutral', cleaning: 'success', 'staff salary': 'info', internet: 'info' }
export const CategoryBadge = ({ category }) => <Tag tone={CAT_TONE[String(category).toLowerCase()] || 'neutral'}>{category}</Tag>

/** expense: { title, category, vendor, status, total, paid, payable, percentPaid, dateLabel } (money = strings, percent from API) */
export function ExpenseCard({ expense: e, footer }) {
  return (
    <div className="mm-card">
      <div className="flex items-start justify-between gap-2">
        <div><CategoryBadge category={e.category} /><h3 className="font-serif text-lg font-semibold mt-1">{e.title}</h3>
          <span className="mm-hint">{[e.vendor, e.dateLabel].filter(Boolean).join(' · ')}</span></div>
        <StatusBadge status={e.status} />
      </div>
      <div className="mm-exp mt-3">
        <div><b className="mm-num" style={{ fontSize: 17 }}><Money value={e.total} /></b>Incurred</div>
        <div><b className="mm-num" style={{ fontSize: 17 }}><Money value={e.paid} /></b>Paid</div>
        <div><b className="mm-num" style={{ fontSize: 17 }}><Money value={e.payable} /></b>Payable</div>
      </div>
      <div className="mm-progress" role="progressbar" aria-valuenow={e.percentPaid} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${e.percentPaid}%` }} /></div>
      {footer}
    </div>
  )
}
/** payments: [{ id, dateLabel, methodLabel, note, amount }] */
export const ExpensePaymentList = ({ payments }) => (
  <div>{payments.map((p) => <ListRow key={p.id} title={p.dateLabel} subtitle={[p.methodLabel, p.note].filter(Boolean).join(' · ')} right={<b className="mm-num"><Money value={p.amount} /></b>} />)}</div>
)

/** rows: [{ billLabel, applied, status }] status = bill status after allocation */
export const PaymentAllocationTable = ({ rows }) => (
  <div className="mm-table"><table style={{ minWidth: 0 }}>
    <thead><tr><th>Bill</th><th className="mm-right">Applied</th><th>After</th></tr></thead>
    <tbody>{rows.map((r) => <tr key={r.billLabel}><td>{r.billLabel}</td><td className="mm-right"><Money value={r.applied} /></td><td><StatusBadge status={r.status} /></td></tr>)}</tbody>
  </table></div>
)

/** steps: ['Set period', 'Review preview', 'Confirm']  current: 0-based index */
export const Stepper = ({ steps, current }) => (
  <ol className="mm-steps">{steps.map((s, i) => <li key={s} data-n={i + 1} data-state={i < current ? 'done' : i === current ? 'now' : undefined}>{s}</li>)}</ol>
)
export const BillGenerationStepper = ({ current }) => <Stepper steps={['Set period', 'Review preview', 'Confirm']} current={current} />
