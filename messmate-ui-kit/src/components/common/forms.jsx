import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react'
import { addDays, endOfMonth, format, startOfMonth, startOfWeek, subMonths, endOfWeek } from 'date-fns'
import { Eye, EyeOff, ImagePlus, Search, X } from 'lucide-react'

/** Wraps any input (native, shadcn Input, MoneyInput...). Pass the same id to the child. */
export function FormField({ label, htmlFor, hint, error, required, children, className = '' }) {
  return (
    <div className={`mm-field ${className}`}>
      {label && <label htmlFor={htmlFor}>{label}{required && <span aria-hidden className="text-destructive"> *</span>}</label>}
      {children}
      {error ? <span role="alert" className="mm-error">{error}</span> : hint ? <span className="mm-hint">{hint}</span> : null}
    </div>
  )
}

export const Input = forwardRef(function Input({ invalid, className = '', ...p }, ref) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={`mm-input ${className}`} {...p} />
})

export function SearchInput({ value, onChange, placeholder = 'Search…', hint, ...p }) {
  return (
    <div className="mm-search">
      <Search size={16} aria-hidden />
      <input className="mm-input" type="search" value={value} placeholder={placeholder} aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)} {...p} />
      {hint && <span className="mm-kbd" style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)' }}>{hint}</span>}
    </div>
  )
}

export const FilterBar = ({ children, className = '' }) => <div className={`mm-filters ${className}`}>{children}</div>

/** items: [{ key, label }] */
export function FilterChips({ items, onRemove, onClear }) {
  if (!items.length) return null
  return (
    <div className="mm-chips items-center" aria-label="Active filters">
      {items.map((i) => (
        <span key={i.key} className="mm-fchip">{i.label}
          <button type="button" aria-label={`Remove ${i.label}`} onClick={() => onRemove(i.key)}><X size={14} /></button></span>
      ))}
      {onClear && <button type="button" className="mm-btn mm-btn-ghost mm-btn-sm underline" onClick={onClear}>Clear all</button>}
    </div>
  )
}

/** Value is a decimal STRING ("3000.50"). Never parse it to a float. */
export const MoneyInput = forwardRef(function MoneyInput({ value, onChange, invalid, ...p }, ref) {
  const clean = (s) => { const x = s.replace(/[^\d.]/g, ''); const [a, ...b] = x.split('.'); return b.length ? `${a}.${b.join('').slice(0, 2)}` : a }
  return (
    <div className="mm-affix" data-invalid={invalid || undefined}>
      <span>₹</span>
      <input ref={ref} className="mm-input mm-num" inputMode="decimal" value={value ?? ''} aria-invalid={invalid || undefined}
        onChange={(e) => onChange(clean(e.target.value))} {...p} />
    </div>
  )
})

export const PhoneInput = forwardRef(function PhoneInput({ value, onChange, invalid, ...p }, ref) {
  return (
    <div className="mm-affix" data-invalid={invalid || undefined}>
      <span>+91</span>
      <input ref={ref} className="mm-input" inputMode="tel" value={value ?? ''} aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))} {...p} />
    </div>
  )
})

function strength(v) {
  let s = 0
  if (v.length >= 8) s++
  if (/[A-Z]/.test(v) && /\d/.test(v)) s++
  if (/[^A-Za-z0-9]/.test(v)) s++
  if (v.length >= 12) s++
  return v ? Math.max(1, s) : 0
}
export const PasswordInput = forwardRef(function PasswordInput({ value = '', onChange, showStrength, invalid, ...p }, ref) {
  const [show, setShow] = useState(false)
  const s = strength(value)
  return (
    <div className="grid gap-2">
      <div className="mm-affix" data-invalid={invalid || undefined}>
        <input ref={ref} className="mm-input" type={show ? 'text' : 'password'} value={value} aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)} {...p} />
        <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((x) => !x)}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
      {showStrength && <div className="mm-meter" data-strong={s >= 3} aria-hidden>{[1, 2, 3, 4].map((n) => <i key={n} data-on={n <= s} />)}</div>}
    </div>
  )
})

const iso = (d) => format(d, 'yyyy-MM-dd')
const PRESETS = () => {
  const t = new Date()
  return [
    { key: 'today', label: 'Today', from: iso(t), to: iso(t) },
    { key: 'week', label: 'This week', from: iso(startOfWeek(t, { weekStartsOn: 1 })), to: iso(endOfWeek(t, { weekStartsOn: 1 })) },
    { key: 'month', label: 'This month', from: iso(startOfMonth(t)), to: iso(endOfMonth(t)) },
    { key: 'last', label: 'Last month', from: iso(startOfMonth(subMonths(t, 1))), to: iso(endOfMonth(subMonths(t, 1))) },
  ]
}
/** from / to are 'yyyy-MM-dd' strings. onChange({from, to}) */
export function DateRangeFilter({ from, to, onChange, presets = true }) {
  const list = useMemo(PRESETS, [])
  return (
    <div className="grid gap-2">
      <div className="mm-range">
        <input className="mm-input" type="date" aria-label="From" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} />
        <span aria-hidden>→</span>
        <input className="mm-input" type="date" aria-label="To" value={to} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} />
      </div>
      {presets && <div className="mm-chips">{list.map((p) => (
        <button key={p.key} type="button" className="mm-chip-btn" aria-pressed={p.from === from && p.to === to} onClick={() => onChange({ from: p.from, to: p.to })}>{p.label}</button>))}</div>}
    </div>
  )
}

/** Drag-and-drop or click. Validates type + size on the client (the server must validate again). */
export function FileDropzone({ accept = 'application/pdf,image/jpeg,image/png', maxSizeMB = 5, multiple = false, onFiles, onReject, title = 'Drop file here', hint }) {
  const id = useId()
  const [over, setOver] = useState(false)
  const types = accept.split(',').map((s) => s.trim())
  const take = (list) => {
    const ok = [], bad = []
    ;[...list].forEach((f) => {
      if (!types.some((t) => (t.endsWith('/*') ? f.type.startsWith(t.slice(0, -1)) : f.type === t))) bad.push(`${f.name}: file type not allowed`)
      else if (f.size > maxSizeMB * 1024 * 1024) bad.push(`${f.name}: larger than ${maxSizeMB} MB`)
      else ok.push(f)
    })
    if (ok.length) onFiles(multiple ? ok : ok.slice(0, 1))
    if (bad.length) onReject?.(bad)
  }
  return (
    <label htmlFor={id} className="mm-drop" data-over={over}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}>
      <b>{title}</b> or click to browse<br /><span className="mm-hint">{hint || `Up to ${maxSizeMB} MB`}</span>
      <input id={id} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = '' }} />
    </label>
  )
}

/** files: File[]  Controlled. Shows previews. */
export function ImageUploader({ files, onChange, max = 3, maxSizeMB = 5, onReject }) {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls])
  const ref = useRef()
  const add = (list) => {
    const ok = [...list].filter((f) => f.type.startsWith('image/') && f.size <= maxSizeMB * 1048576)
    if (ok.length < list.length) onReject?.([`Only images up to ${maxSizeMB} MB are allowed`])
    onChange([...files, ...ok].slice(0, max))
  }
  return (
    <div className="mm-thumbs">
      {files.map((f, i) => (
        <div className="mm-thumb" key={i}><img src={urls[i]} alt={f.name} />
          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}><X size={12} /></button></div>
      ))}
      {files.length < max && (
        <button type="button" className="mm-thumb" data-add aria-label="Add image" onClick={() => ref.current.click()}><ImagePlus size={20} /></button>)}
      <input ref={ref} type="file" hidden accept="image/*" multiple onChange={(e) => { add(e.target.files); e.target.value = '' }} />
    </div>
  )
}

export const CheckField = ({ label, ...p }) => <label className="mm-check"><input type="checkbox" {...p} />{label}</label>
export const SwitchField = ({ label, hint, ...p }) => (
  <label className="mm-switch"><span>{label}{hint && <><br /><span className="mm-hint">{hint}</span></>}</span><input type="checkbox" role="switch" {...p} /></label>
)
/** options: [{ value, label, icon? }] */
export function RadioCards({ name, value, onChange, options }) {
  return (
    <div className="mm-radiocards" role="radiogroup">
      {options.map((o) => (
        <label key={o.value}><input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />{o.icon}{o.label}</label>
      ))}
    </div>
  )
}
