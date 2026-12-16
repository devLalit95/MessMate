import { Toaster as SonnerToaster } from 'sonner'

export function AppToaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      toastOptions={{
        style: {
          background: 'var(--mm-popover)',
          color: 'var(--mm-popover-foreground)',
          border: '1px solid var(--mm-border)',
          borderRadius: 'var(--mm-radius-panel)',
          boxShadow: 'var(--mm-shadow-elevated)',
          fontFamily: 'var(--mm-font-sans)',
          fontSize: 'var(--mm-text-body)',
        },
      }}
    />
  )
}
