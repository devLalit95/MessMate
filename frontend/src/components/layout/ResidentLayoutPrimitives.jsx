export function PageContainer({ children, narrow = false, className = '' }) {
  return (
    <div className={`mm-page-container ${narrow ? 'mm-page-container-narrow' : ''} ${className}`.trim()}>
      {children}
    </div>
  )
}

export function PageHeader({ title, description, actions, eyebrow, className = '' }) {
  return (
    <header className={`mm-resident-page-header ${className}`.trim()}>
      <div className="mm-resident-page-header-copy">
        {eyebrow && <p className="mm-label mb-1">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="mm-resident-page-desc">{description}</p>}
      </div>
      {actions && <div className="mm-resident-page-actions">{actions}</div>}
    </header>
  )
}

export function SectionHeader({ title, description, actions, id, className = '' }) {
  return (
    <div className={`mm-section-header ${className}`.trim()}>
      <div>
        <h2 id={id}>{title}</h2>
        {description && <p className="mm-section-desc">{description}</p>}
      </div>
      {actions && <div className="mm-section-actions">{actions}</div>}
    </div>
  )
}

export function ResponsiveGrid({ minWidth = '280px', gap = '16px', className = '', style, children }) {
  return (
    <div
      className={`mm-rgrid ${className}`.trim()}
      style={{ '--mm-rgrid-min': minWidth, '--mm-rgrid-gap': gap, ...style }}
    >
      {children}
    </div>
  )
}

export function FormSection({ title, description, actions, children, onSubmit, className = '', noValidate = false }) {
  const Tag = onSubmit ? 'form' : 'section'
  return (
    <Tag
      className={`mm-form-section ${className}`.trim()}
      onSubmit={onSubmit}
      noValidate={onSubmit ? noValidate : undefined}
    >
      {(title || description) && (
        <div className="mm-form-section-head">
          {title && <h2>{title}</h2>}
          {description && <p>{description}</p>}
        </div>
      )}
      <div className="mm-form-section-body">{children}</div>
      {actions && <div className="mm-form-section-actions">{actions}</div>}
    </Tag>
  )
}
