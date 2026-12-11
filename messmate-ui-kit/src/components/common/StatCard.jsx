export default function StatCard({ label, value, note, tone = 'neutral', icon: Icon }) {
  return (
    <div className="mm-stat" data-tone={tone}>
      <div className="flex items-center justify-between">
        <span className="mm-label">{label}</span>
        {Icon && <Icon size={16} aria-hidden className="text-muted-foreground" />}
      </div>
      <div className="mm-stat-value">{value}</div>
      {note && <div className="mm-stat-note">{note}</div>}
    </div>
  )
}
