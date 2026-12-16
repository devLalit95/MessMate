import Money from './Money'
import StatusBadge from './StatusBadge'

// bill: { periodLabel, dueLabel, room, status, items:[{label, amount}], total, paid, balance, percentPaid }
// All money values are strings from the API. percentPaid is computed on the backend.
export default function BillCard({ bill, footer }) {
  return (
    <div className="mm-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">{bill.periodLabel} bill</h3>
          <span className="mm-label">Due {bill.dueLabel}{bill.room ? ` · Room ${bill.room}` : ''}</span>
        </div>
        <StatusBadge status={bill.status} />
      </div>
      <table className="mm-ledger mt-2">
        <tbody>
          {bill.items.map((i) => (<tr key={i.label}><td>{i.label}</td><td><Money value={i.amount} /></td></tr>))}
          <tr className="mm-total"><td>Total payable</td><td><Money value={bill.total} /></td></tr>
        </tbody>
      </table>
      <div className="mm-progress" role="progressbar" aria-valuenow={bill.percentPaid} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${bill.percentPaid}%` }} />
      </div>
      <div className="mm-split"><span>Paid <Money value={bill.paid} /></span><span>Balance <Money value={bill.balance} /></span></div>
      {footer && (<><hr className="mm-divider" />{footer}</>)}
    </div>
  )
}
