import { forwardRef, useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { Spinner } from '../common/feedback.jsx'
import StatusBadge from '../common/StatusBadge.jsx'

const VARIANT_CLASS = {
  primary: 'mm-btn-primary',
  secondary: 'mm-btn-secondary',
  outline: 'mm-btn-outline',
  ghost: 'mm-btn-ghost',
  destructive: 'mm-btn-destructive',
  danger: 'mm-btn-danger',
}

const SIZE_CLASS = {
  sm: 'mm-btn-sm',
  md: '',
  lg: 'mm-btn-lg',
}

export const Button = forwardRef(function Button(
  {
    as: Cmp = 'button',
    variant = 'secondary',
    size = 'md',
    loading = false,
    loadingText,
    fullWidth = false,
    className = '',
    disabled,
    children,
    type,
    ...props
  },
  ref,
) {
  const classes = [
    'mm-btn',
    VARIANT_CLASS[variant] || '',
    SIZE_CLASS[size] || '',
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (Cmp !== 'button') {
    return (
      <Cmp ref={ref} className={classes} {...props}>
        {children}
      </Cmp>
    )
  }

  return (
    <button
      ref={ref}
      type={type || 'button'}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="mm-loading-button-content">
          <span aria-hidden="true">{children}</span>
          <span className="mm-inline-loader"><Spinner size="sm" tone="current" />{loadingText}</span>
        </span>
      ) : (
        children
      )}
    </button>
  )
})

export const IconButton = forwardRef(function IconButton(
  { label, variant = 'ghost', className = '', type = 'button', children, ...props },
  ref,
) {
  const variantCls = variant === 'outline' ? 'mm-iconbtn-outline' : ''
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={props.title || label}
      className={`mm-iconbtn ${variantCls} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
})

export function Card({ className = '', elevated = false, children, ...props }) {
  return (
    <div
      className={`mm-card ${elevated ? 'mm-card-elevated' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className = '', children, ...props }) {
  return (
    <div className={`mm-card-header ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ as: Cmp = 'h3', className = '', children, ...props }) {
  return (
    <Cmp className={`mm-card-title ${className}`.trim()} {...props}>
      {children}
    </Cmp>
  )
}

export function CardDescription({ className = '', children, ...props }) {
  return (
    <p className={`mm-card-desc ${className}`.trim()} {...props}>
      {children}
    </p>
  )
}

export function CardContent({ className = '', children, ...props }) {
  return (
    <div className={`mm-card-content ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export function CardFooter({ className = '', children, ...props }) {
  return (
    <div className={`mm-card-footer ${className}`.trim()} {...props}>
      {children}
    </div>
  )
}

export const Select = forwardRef(function Select({ invalid, className = '', children, ...props }, ref) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`mm-input mm-select ${className}`.trim()}
      {...props}
    >
      {children}
    </select>
  )
})

export const Textarea = forwardRef(function Textarea({ invalid, className = '', rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={`mm-input ${className}`.trim()}
      {...props}
    />
  )
})

export function Checkbox({ label, hint, className = '', ...props }) {
  return (
    <label className={`mm-check ${className}`.trim()}>
      <input type="checkbox" {...props} />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )
}

export function RadioGroup({ name, value, onChange, options, label, className = '' }) {
  const autoName = useId()
  const groupName = name || autoName
  return (
    <div className={`mm-radio-group ${className}`.trim()} role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <label key={opt.value} className="mm-check">
          <input
            type="radio"
            name={groupName}
            value={opt.value}
            checked={value === opt.value}
            disabled={opt.disabled}
            onChange={() => onChange(opt.value)}
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  )
}

export function Switch({ label, hint, className = '', ...props }) {
  return (
    <label className={`mm-switch ${className}`.trim()}>
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block mm-hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" {...props} />
    </label>
  )
}

export function Divider({ className = '' }) {
  return <hr className={`mm-divider-solid ${className}`.trim()} />
}

export function Accordion({ title, badge, defaultOpen = false, children, className = '' }) {
  return (
    <details className={`mm-accordion ${className}`.trim()} open={defaultOpen}>
      <summary className="mm-accordion-summary">
        <span className="mm-accordion-title">
          {title}
          {badge !== undefined && badge !== null && <span className="mm-count">{badge}</span>}
        </span>
        <ChevronDown size={16} className="mm-accordion-chevron" aria-hidden="true" />
      </summary>
      <div className="mm-accordion-body">{children}</div>
    </details>
  )
}

export { StatusBadge as Badge }
export { Input, FormField, FilterBar, SearchInput } from '../common/forms.jsx'
export { Tabs, TabPanel, SegmentedControl, Pagination, Breadcrumbs } from '../common/navigation.jsx'
export { Avatar, DataTable, Tag, DetailList, InfoRow, ListRow, Timeline } from '../common/data.jsx'
export { Dropdown as DropdownMenu, DropdownItem, DropdownSeparator } from '../common/menus.jsx'
export { Modal as Dialog, ConfirmDialog as ConfirmationDialog } from '../common/dialogs.jsx'
export { Tip as Tooltip, AlertBanner as InlineAlert, ErrorState, Skeleton, CardSkeleton, TableSkeleton } from '../common/feedback.jsx'
export { default as EmptyState } from '../common/EmptyState.jsx'
