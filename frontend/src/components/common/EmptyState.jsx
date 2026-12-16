import { AlertTriangle, Inbox, Lock, SearchX } from 'lucide-react'

const DEFAULT_ICONS = {
  empty: Inbox,
  filtered: SearchX,
  error: AlertTriangle,
  permission: Lock,
}

export default function EmptyState({
  icon: CustomIcon,
  variant = 'empty',
  title,
  description,
  action,
  className = '',
}) {
  const Icon = CustomIcon || DEFAULT_ICONS[variant] || Inbox
  return (
    <div
      className={`mm-empty ${className}`}
      role={variant === 'error' ? 'alert' : undefined}
    >
      <div className="mm-empty-icon" aria-hidden="true">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <strong className="text-[15px] font-semibold text-foreground">{title}</strong>
      {description && (
        <p className="text-[13.5px] text-muted-foreground max-w-[44ch] m-0">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
