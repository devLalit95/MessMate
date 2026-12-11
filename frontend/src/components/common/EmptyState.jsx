export default function EmptyState({ title, description, action }) {
  return (
    <div className="mm-empty">
      <div className="mm-plate" aria-hidden />
      <strong className="font-serif text-base">{title}</strong>
      {description && <p className="text-sm text-muted-foreground mt-1 mb-3">{description}</p>}
      {action}
    </div>
  )
}
