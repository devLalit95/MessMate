export default function PageHeader({ title, description, actions }) {
  return (
    <div className="mm-page-header">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
