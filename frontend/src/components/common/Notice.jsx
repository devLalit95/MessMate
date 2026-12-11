export default function Notice({ title, children, meta }) {
  return (
    <div className="mm-notice">
      <strong>{title}</strong>
      <div className="text-sm mt-1">{children}</div>
      {meta && <div className="mm-label mt-2" style={{ color: 'inherit', opacity: .75 }}>{meta}</div>}
    </div>
  )
}
