// Charts are display-only. Pass already-aggregated numbers from the backend reports API.
const color = (t) => `var(--mm-${t})`

export function ChartCard({ title, action, legend, children }) {
  return (
    <div className="mm-card">
      <div className="flex items-start justify-between gap-2 mb-3"><h3 className="font-serif text-lg font-semibold">{title}</h3>{action}</div>
      {children}
      {legend && <div className="mm-legend">{legend.map((l) => <span key={l.label}><s style={{ background: color(l.tone) }} />{l.label}</span>)}</div>}
    </div>
  )
}

/** series: [{ label, tone }]  data: [{ label, values: [n per series] }]  e.g. charges / received / expenses */
export function GroupedBarChart({ series, data }) {
  const max = Math.max(1, ...data.flatMap((d) => d.values))
  return (
    <div role="img" aria-label="Bar chart">
      <div className="mm-bars">{data.map((d) => (
        <div key={d.label} className="mm-bars-grp">{d.values.map((v, i) => <i key={i} title={`${series[i].label}: ${v}`} style={{ height: `${(v / max) * 100}%`, background: color(series[i].tone) }} />)}</div>))}</div>
      <div className="mm-bars-x">{data.map((d) => <span key={d.label}>{d.label}</span>)}</div>
    </div>
  )
}

/** series: [{ key, label, tone, dashed? }]  data: [{ label, <key>: number }] */
export function LineTrendChart({ series, data, height = 130 }) {
  const W = 300, pad = 10, top = 12, bottom = height - 20
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0)))
  const x = (i) => pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1)
  const y = (v) => bottom - (v / max) * (bottom - top)
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="Trend chart">
      <g stroke="var(--mm-border)"><line x1="0" y1={bottom} x2={W} y2={bottom} /><line x1="0" y1={(top + bottom) / 2} x2={W} y2={(top + bottom) / 2} strokeDasharray="3 4" /></g>
      {series.map((s, si) => {
        const pts = data.map((d, i) => `${x(i)},${y(d[s.key] || 0)}`).join(' ')
        return (
          <g key={s.key}>
            {si === 0 && <polygon points={`${x(0)},${bottom} ${pts} ${x(data.length - 1)},${bottom}`} fill={color(s.tone)} opacity=".12" />}
            <polyline points={pts} fill="none" stroke={color(s.tone)} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
          </g>)
      })}
      {data.map((d, i) => <text key={i} x={x(i)} y={height - 4} textAnchor="middle" fontSize="9" fill="var(--mm-muted-foreground)">{d.label}</text>)}
    </svg>
  )
}

/** data: [{ label, value, tone, display? }]  display = preformatted string from API (e.g. '₹45,000') */
export function DonutChart({ data, centerLabel, centerSub }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1
  const stops = data.map((d, index) => { const start = data.slice(0, index).reduce((sum, item) => sum + item.value, 0) / total * 100; return `${color(d.tone)} ${start}% ${start + (d.value / total) * 100}%` }).join(', ')
  return (
    <div className="flex items-center gap-5 flex-wrap">
      <div className="mm-donut" style={{ background: `conic-gradient(${stops})` }} role="img" aria-label="Distribution chart">
        <b>{centerLabel}{centerSub && <small>{centerSub}</small>}</b></div>
      <div className="mm-donut-legend">{data.map((d) => (
        <div key={d.label}><span><s style={{ background: color(d.tone) }} />{d.label}</span><b className="mm-num">{d.display ?? `${Math.round((d.value / total) * 100)}%`}</b></div>))}</div>
    </div>
  )
}
