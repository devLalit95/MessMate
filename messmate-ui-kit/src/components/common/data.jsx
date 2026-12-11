import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { Pagination } from './navigation'
import { TableSkeleton } from './feedback'
import EmptyState from './EmptyState'

const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'
const TONES = ['success', 'warning', 'info', 'danger']
const toneFor = (name = '') => TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length]

/** size: 'sm' | 'md' | 'lg'. Tone is derived from the name unless given. */
export const Avatar = ({ name, tone, size = 'md' }) => (
  <span className="mm-avatar" data-size={size} data-tone={tone || toneFor(name)} aria-hidden>{initials(name)}</span>
)
export const Tag = ({ tone = 'neutral', children }) => <span className="mm-tag" data-tone={tone}>{children}</span>

/** items: [{ label, value }] */
export const DetailList = ({ items }) => (
  <dl className="mm-kv">{items.map((i) => <div key={i.label} className="contents"><dt>{i.label}</dt><dd>{i.value ?? '—'}</dd></div>)}</dl>
)
export const InfoRow = ({ label, children }) => <div className="mm-irow"><span>{label}</span><span>{children}</span></div>
export const ListRow = ({ avatar, title, subtitle, right }) => (
  <div className="mm-lrow">{avatar}<div className="mm-grow">{title}{subtitle && <small>{subtitle}</small>}</div>{right}</div>
)

/** items: [{ title, meta, state: 'done' | 'now' | 'todo' }] (complaint lifecycle, audit history) */
export const Timeline = ({ items }) => (
  <ol className="mm-timeline">{items.map((i, k) => <li key={k} data-state={i.state || 'todo'}><b>{i.title}</b><span>{i.meta}</span></li>)}</ol>
)

/** items: [{ id, title, body, time, read }] */
export function NotificationList({ items, onRead, emptyText = 'You’re all caught up.' }) {
  if (!items.length) return <p className="text-sm text-muted-foreground p-3">{emptyText}</p>
  return (
    <ul className="mm-notes">
      {items.map((n) => {
        const inner = (<><span className="mm-dot" data-read={!!n.read} /><div><b>{n.title}</b>{n.body && <p>{n.body}</p>}</div><time>{n.time}</time></>)
        return <li key={n.id}>{onRead && !n.read ? <button type="button" className="mm-note" onClick={() => onRead(n.id)}>{inner}</button> : <div className="flex gap-3 w-full">{inner}</div>}</li>
      })}
    </ul>
  )
}

/**
 * Controlled, server-side friendly table.
 * columns: [{ key, header, sortable?, align?: 'right'|'center', cell?: (row) => node, width? }]
 * sort: { key, dir: 'asc'|'desc' } | null     onSortChange(sort)
 * selectable + selected (array of ids) + onSelectedChange + bulkActions(count) => node
 * pagination: { page, pageSize, total, onPageChange }
 */
export function DataTable({ columns, data, rowKey = 'id', sort, onSortChange, selectable, selected = [], onSelectedChange,
  bulkActions, loading, empty, pagination, caption }) {
  const ids = data.map((r) => r[rowKey])
  const allOn = ids.length > 0 && ids.every((i) => selected.includes(i))
  const toggleAll = () => onSelectedChange(allOn ? selected.filter((i) => !ids.includes(i)) : [...new Set([...selected, ...ids])])
  const toggle = (id) => onSelectedChange(selected.includes(id) ? selected.filter((i) => i !== id) : [...selected, id])
  const nextSort = (key) => onSortChange(!sort || sort.key !== key ? { key, dir: 'asc' } : sort.dir === 'asc' ? { key, dir: 'desc' } : null)
  const cls = (a) => (a === 'right' ? 'mm-right' : a === 'center' ? 'mm-center' : undefined)

  return (
    <div>
      {selectable && selected.length > 0 && (
        <div className="mm-bulk" role="status"><b>{selected.length}</b> selected {bulkActions?.(selected.length)}</div>)}
      {loading ? <TableSkeleton cols={columns.length} /> : data.length === 0 ? (empty || <EmptyState title="Nothing here yet" />) : (
        <div className="mm-table">
          <table>
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead><tr>
              {selectable && <th style={{ width: 36 }}><label className="mm-check"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all rows" /></label></th>}
              {columns.map((c) => {
                const active = sort?.key === c.key
                return (
                  <th key={c.key} className={cls(c.align)} style={{ width: c.width }} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sortable && onSortChange ? (
                      <button type="button" className="mm-sort" data-dir={active ? sort.dir : undefined} onClick={() => nextSort(c.key)}>
                        {c.header}<span>{active ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ChevronsUpDown size={12} />}</span></button>) : c.header}
                  </th>)
              })}
            </tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row[rowKey]}>
                  {selectable && <td><label className="mm-check"><input type="checkbox" checked={selected.includes(row[rowKey])} onChange={() => toggle(row[rowKey])} aria-label="Select row" /></label></td>}
                  {columns.map((c) => <td key={c.key} className={cls(c.align)}>{c.cell ? c.cell(row) : row[c.key]}</td>)}
                </tr>))}
            </tbody>
          </table>
        </div>)}
      {pagination && !loading && data.length > 0 && <div className="mt-3"><Pagination {...pagination} /></div>}
    </div>
  )
}
