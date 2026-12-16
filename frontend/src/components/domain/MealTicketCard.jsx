import { useEffect, useRef, useState } from 'react'
import { Check, Clock, Coffee, Moon, Sun, Utensils } from 'lucide-react'
import StatusBadge from '../common/StatusBadge.jsx'
import { LoadingButton } from '../common/feedback.jsx'

const MEAL_META = {
  breakfast: { label: 'Breakfast', icon: Coffee },
  lunch: { label: 'Lunch', icon: Sun },
  dinner: { label: 'Dinner', icon: Moon },
}

export default function MealTicketCard({
  kind = 'meal',
  time,
  items = [],
  attending = false,
  recordStatus,
  locked = false,
  loading = false,
  cutoffLabel,
  onToggle,
}) {
  const key = String(kind).toLowerCase()
  const meta = MEAL_META[key] || { label: kind, icon: Utensils }
  const Icon = meta.icon

  const waitingForConfirmRef = useRef(false)
  const prevAttendingRef = useRef(attending)
  const [pulseFill, setPulseFill] = useState(false)

  useEffect(() => {
    const wasAttending = prevAttendingRef.current
    prevAttendingRef.current = attending
    if (!wasAttending && attending && waitingForConfirmRef.current) {
      waitingForConfirmRef.current = false
      const startTimer = window.setTimeout(() => setPulseFill(true), 0)
      const endTimer = window.setTimeout(() => setPulseFill(false), 680)
      return () => {
        window.clearTimeout(startTimer)
        window.clearTimeout(endTimer)
      }
    }
    if (!loading) {
      waitingForConfirmRef.current = false
    }
  }, [attending, loading])

  const handleAction = () => {
    if (!attending) {
      waitingForConfirmRef.current = true
    }
    onToggle?.()
  }

  let badgeStatus
  let badgeLabel
  if (attending) {
    badgeStatus = 'marked'
    badgeLabel = 'Marked'
  } else if (recordStatus && recordStatus !== 'PRESENT') {
    badgeStatus = recordStatus
  } else if (locked) {
    badgeStatus = 'closed'
    badgeLabel = 'Closed'
  } else {
    badgeStatus = 'open'
    badgeLabel = 'Open'
  }

  const canAct = Boolean(onToggle) && !locked && !(recordStatus && recordStatus !== 'PRESENT')

  return (
    <article
      className="mm-meal-card"
      data-attending={attending ? 'true' : 'false'}
      data-pulse={pulseFill ? 'true' : 'false'}
      data-locked={locked ? 'true' : 'false'}
    >
      <span className="mm-meal-card-ripple" aria-hidden="true" />
      <div className="mm-meal-card-inner">
        <div className="mm-meal-card-head">
          <div className="mm-meal-card-title-wrap">
            <span className="mm-meal-card-icon" aria-hidden="true">
              <Icon size={18} strokeWidth={1.9} />
            </span>
            <div>
              <h3 className="mm-meal-card-title">{meta.label}</h3>
              {time && <p className="mm-meal-card-time mm-num">{time}</p>}
            </div>
          </div>
          <StatusBadge status={badgeStatus} label={badgeLabel} />
        </div>

        <div className="mm-meal-card-body">
          {items.length > 0 ? (
            <ul className="mm-meal-card-items" aria-label={`${meta.label} menu`}>
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="mm-meal-card-empty">Menu items not listed.</p>
          )}
        </div>

        <div className="mm-meal-card-foot">
          <div className="mm-meal-card-cutoff">
            {locked ? (
              <span className="mm-meal-closed-note">
                <Clock size={13} aria-hidden="true" />
                <span>{recordStatus && recordStatus !== 'PRESENT' ? 'Attendance locked' : 'Cutoff passed'}</span>
              </span>
            ) : (
              cutoffLabel || <span className="mm-hint">Open for marking</span>
            )}
          </div>

          {canAct && (
            <LoadingButton
              type="button"
              loading={loading}
              loadingText={attending ? 'Cancelling…' : 'Marking…'}
              disabled={loading}
              aria-pressed={attending}
              onClick={handleAction}
              className={`mm-btn mm-btn-sm ${attending ? 'mm-btn-outline' : 'mm-btn-primary'}`}
            >
              {attending ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check size={14} aria-hidden="true" />
                  <span>Marked · Cancel</span>
                </span>
              ) : (
                'Mark meal'
              )}
            </LoadingButton>
          )}
        </div>
      </div>
    </article>
  )
}
