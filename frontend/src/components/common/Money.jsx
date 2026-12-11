// Display-only. Amounts must arrive from the API as strings ("7460.00"); never do float math on them here.
const fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })

// eslint-disable-next-line react-refresh/only-export-components
export function formatMoney(value) {
  if (value === null || value === undefined || value === '') return '—'
  const v = typeof value === 'object' && value.$numberDecimal ? value.$numberDecimal : value
  return fmt.format(v) // Intl accepts decimal strings
}

export default function Money({ value, className = '' }) {
  return <span className={`mm-num ${className}`}>{formatMoney(value)}</span>
}
