import { Download, FileText } from 'lucide-react'
import { DateRangeFilter } from '../common/forms'

export const ExportButtons = ({ onPdf, onExcel, loading }) => (
  <div className="mm-chips">
    {onPdf && <button type="button" className="mm-btn" onClick={onPdf} disabled={loading}><FileText size={16} aria-hidden />PDF</button>}
    {onExcel && <button type="button" className="mm-btn" onClick={onExcel} disabled={loading}><Download size={16} aria-hidden />Excel</button>}
  </div>
)

/** reports: [{ value, label }]  value: { report, from, to } */
export function ReportFilterPanel({ reports, value, onChange, onGenerate, onPdf, onExcel, loading }) {
  return (
    <div className="mm-card grid gap-3">
      <div className="mm-field"><label htmlFor="mm-report">Report</label>
        <select id="mm-report" className="mm-input" value={value.report} onChange={(e) => onChange({ ...value, report: e.target.value })}>
          {reports.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select></div>
      <DateRangeFilter from={value.from} to={value.to} onChange={(r) => onChange({ ...value, ...r })} />
      <div className="flex gap-2 flex-wrap"><button type="button" className="mm-btn mm-btn-primary" onClick={onGenerate} disabled={loading}>{loading ? 'Generating…' : 'Generate'}</button>
        <ExportButtons onPdf={onPdf} onExcel={onExcel} loading={loading} /></div>
    </div>
  )
}
