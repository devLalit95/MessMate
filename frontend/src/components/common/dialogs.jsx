import { useEffect, useRef, useState } from 'react'
import { LoadingButton } from './feedback.jsx'

function useNativeDialog(open, onClose) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  const props = {
    ref,
    onClose, // fires on Esc and on d.close()
    onClick: (e) => { if (e.target === ref.current) onClose() }, // click on backdrop
  }
  return props
}

/** Generic modal. Native <dialog>: focus trap, Esc to close, backdrop. */
export function Modal({ open, onClose, title, children, footer, sheet = false }) {
  const p = useNativeDialog(open, onClose)
  return (
    <dialog {...p} className={sheet ? 'mm-dialog mm-sheet' : 'mm-dialog'} aria-label={title}>
      <div className="mm-dialog-body">{title && <h2>{title}</h2>}{children}{footer && <div className="mm-dialog-foot">{footer}</div>}</div>
    </dialog>
  )
}

/** Replaces window.confirm(). tone: 'danger' | 'primary' */
export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger', loading, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<>
        <button type="button" className="mm-btn" onClick={onClose} disabled={loading}>{cancelLabel}</button>
        <LoadingButton className={`mm-btn ${tone === 'danger' ? 'mm-btn-danger' : 'mm-btn-primary'}`} onClick={onConfirm} loading={loading} loadingText="Please wait…">{confirmLabel}</LoadingButton>
      </>}>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </Modal>
  )
}

/** For reversals, overrides, rejections: the reason is mandatory and sent to the API for the audit trail. */
export function ReasonDialog({ open, title, description, label = 'Reason (required)', confirmLabel = 'Confirm', minLength = 3, loading, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const ok = reason.trim().length >= minLength
  const close = () => { setReason(''); onClose() }
  return (
    <Modal open={open} onClose={close} title={title}
      footer={<>
        <button type="button" className="mm-btn" onClick={close} disabled={loading}>Cancel</button>
        <LoadingButton className="mm-btn mm-btn-danger" disabled={!ok} loading={loading} loadingText="Please wait…" onClick={() => onConfirm(reason.trim())}>{confirmLabel}</LoadingButton>
      </>}>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      <div className="mm-field"><label htmlFor="mm-reason">{label}</label>
        <input id="mm-reason" className="mm-input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
    </Modal>
  )
}

/** Side sheet containing a form. children = fields. onSubmit(event) */
export function FormSheet({ open, onClose, title, onSubmit, submitLabel = 'Save', loading, children }) {
  const p = useNativeDialog(open, onClose)
  return (
    <dialog {...p} className="mm-dialog mm-sheet" aria-label={title}>
      <form className="mm-dialog-body" onSubmit={(e) => { e.preventDefault(); onSubmit(e) }}>
        <div className="grid gap-4"><h2>{title}</h2>{children}</div>
        <div className="mm-dialog-foot">
          <button type="button" className="mm-btn" onClick={onClose} disabled={loading}>Cancel</button>
          <LoadingButton type="submit" className="mm-btn mm-btn-primary" loading={loading} loadingText="Saving…">{submitLabel}</LoadingButton>
        </div>
      </form>
    </dialog>
  )
}
