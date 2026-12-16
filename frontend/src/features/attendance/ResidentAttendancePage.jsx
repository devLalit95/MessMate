import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Utensils, XCircle } from 'lucide-react'
import { listOwnAttendance } from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatCard from '../../components/common/StatCard.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { CardSkeleton, TableSkeleton } from '../../components/common/feedback.jsx'
import { Button, IconButton, Input } from '../../components/ui/primitives.jsx'
import './resident-attendance.css'

const MEAL_TYPES = [
  { key: 'breakfast', short: 'B', label: 'Breakfast' },
  { key: 'lunch', short: 'L', label: 'Lunch' },
  { key: 'dinner', short: 'D', label: 'Dinner' },
]

const STATUS_TEXT = {
  PRESENT: 'Marked',
  ABSENT: 'Absent',
  CANCELLED: 'Cancelled',
}

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function ResidentAttendancePage() {
  const today = localToday()
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [selectedDate, setSelectedDate] = useState(() => today)

  const [year, monthNumber] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const start = `${month}-01`
  const end = `${month}-${String(daysInMonth).padStart(2, '0')}`
  const leadEmpty = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7
  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${start}T00:00:00Z`))

  const query = useQuery({
    queryKey: ['attendance', 'own', 'month', month],
    queryFn: () => listOwnAttendance({ dateFrom: start, dateTo: end, limit: 100 }),
  })

  const records = query.data?.data?.attendance ?? []
  const lookup = new Map(records.map((record) => [`${record.date}-${record.mealType}`, record]))

  const markedCount = records.filter((item) => item.status === 'PRESENT').length
  const absentCount = records.filter((item) => item.status === 'ABSENT').length
  const cancelledCount = records.filter((item) => item.status === 'CANCELLED').length

  const uniqueDates = [...new Set(records.map((record) => record.date))].sort().reverse()
  const activeSelectedDate = selectedDate.startsWith(month) ? selectedDate : ''

  const handleMonthChange = (nextMonth) => {
    setMonth(nextMonth)
    if (nextMonth === today.slice(0, 7)) {
      setSelectedDate(today)
    } else {
      setSelectedDate(`${nextMonth}-01`)
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Attendance"
        description="Monthly meal attendance calendar and daily history."
        actions={
          <div className="resident-attendance-controls">
            <IconButton
              variant="outline"
              label="Previous month"
              onClick={() => handleMonthChange(shiftMonth(month, -1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </IconButton>
            <div className="resident-attendance-month-input">
              <Input
                type="month"
                aria-label="Select month"
                value={month}
                onChange={(event) => {
                  if (event.target.value) handleMonthChange(event.target.value)
                }}
              />
            </div>
            <IconButton
              variant="outline"
              label="Next month"
              onClick={() => handleMonthChange(shiftMonth(month, 1))}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </IconButton>
            <Button as={Link} to="/meals" variant="primary" size="sm">
              <Utensils size={15} aria-hidden="true" />
              <span>Mark today’s meals</span>
            </Button>
          </div>
        }
      />

      {query.error && (
        <EmptyState
          variant="error"
          title="Could not load attendance records"
          description={getApiErrorMessage(query.error)}
          action={<Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button>}
        />
      )}

      {query.isLoading && (
        <>
          <div className="mm-stat-grid mm-stat-grid-4">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
          <TableSkeleton rows={6} cols={4} label="Loading attendance calendar and records…" />
        </>
      )}

      {!query.isLoading && !query.error && (
        <>
          <div className="mm-stat-grid mm-stat-grid-4">
            <StatCard
              label="Marked meals"
              value={markedCount}
              note={monthLabel}
              tone="success"
              icon={CheckCircle2}
            />
            <StatCard
              label="Absent"
              value={absentCount}
              note="Missed after marking or cutoff"
              tone={absentCount > 0 ? 'danger' : 'neutral'}
              icon={XCircle}
            />
            <StatCard
              label="Cancelled"
              value={cancelledCount}
              note="Cancelled before cutoff"
              tone="neutral"
              icon={CalendarDays}
            />
            <StatCard
              label="Total records"
              value={records.length}
              note={`${uniqueDates.length} day${uniqueDates.length === 1 ? '' : 's'} with records`}
              tone="info"
              icon={ClipboardCheck}
            />
          </div>

          <div className="resident-attendance-split">
            {/* Monthly calendar */}
            <section className="mm-card" aria-labelledby="attendance-calendar-title">
              <SectionHeader
                id="attendance-calendar-title"
                title={monthLabel}
                description="Select any day to inspect meal statuses."
              />

              <div className="resident-cal-grid" role="grid" aria-label={`Attendance calendar for ${monthLabel}`}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((dayLabel) => (
                  <div key={dayLabel} className="resident-cal-weekday" aria-hidden="true">
                    {dayLabel}
                  </div>
                ))}

                {Array.from({ length: leadEmpty }, (_, idx) => (
                  <div key={`empty-${idx}`} className="resident-cal-spacer" aria-hidden="true" />
                ))}

                {Array.from({ length: daysInMonth }, (_, idx) => {
                  const dayNum = idx + 1
                  const dateStr = `${month}-${String(dayNum).padStart(2, '0')}`
                  const isToday = dateStr === today
                  const isSelected = dateStr === activeSelectedDate
                  const isFuture = dateStr > today

                  const summaryText = MEAL_TYPES.map((m) => {
                    const rec = lookup.get(`${dateStr}-${m.key}`)
                    return `${m.label}: ${STATUS_TEXT[rec?.status] || 'No record'}`
                  }).join(', ')

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      className="resident-cal-day"
                      data-today={isToday ? 'true' : undefined}
                      data-selected={isSelected ? 'true' : undefined}
                      data-future={isFuture ? 'true' : undefined}
                      aria-pressed={isSelected}
                      aria-label={`${dateStr}, ${summaryText}`}
                      onClick={() => setSelectedDate(dateStr)}
                    >
                      <span className="resident-cal-num mm-num">{dayNum}</span>
                      <span className="resident-cal-meals" aria-hidden="true">
                        {MEAL_TYPES.map((m) => {
                          const rec = lookup.get(`${dateStr}-${m.key}`)
                          return (
                            <span
                              key={m.key}
                              className="resident-cal-tag"
                              data-status={rec?.status || 'NONE'}
                              title={`${m.label}: ${STATUS_TEXT[rec?.status] || 'No record'}`}
                            >
                              {m.short}
                            </span>
                          )
                        })}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="resident-cal-legend" aria-label="Calendar legend">
                <span><i className="resident-cal-swatch" data-status="PRESENT" /> Marked</span>
                <span><i className="resident-cal-swatch" data-status="ABSENT" /> Absent</span>
                <span><i className="resident-cal-swatch" data-status="CANCELLED" /> Cancelled</span>
                <span><i className="resident-cal-swatch" data-status="NONE" /> No record</span>
                <span className="resident-cal-order">Order: B (Breakfast) · L (Lunch) · D (Dinner)</span>
              </div>
            </section>

            {/* Selected day detail + daily records */}
            <div className="resident-attendance-side">
              {activeSelectedDate && (
                <section className="mm-card" aria-labelledby="selected-day-title">
                  <div className="resident-selected-day-head">
                    <div>
                      <h2 id="selected-day-title" className="mm-card-title">
                        {new Intl.DateTimeFormat('en-IN', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'short',
                          timeZone: 'UTC',
                        }).format(new Date(`${activeSelectedDate}T00:00:00Z`))}
                      </h2>
                      <p className="mm-card-desc">Meal breakdown for {activeSelectedDate}</p>
                    </div>
                    {activeSelectedDate === today && <StatusBadge status="active" label="Today" />}
                  </div>

                  <div className="resident-selected-meals">
                    {MEAL_TYPES.map((m) => {
                      const rec = lookup.get(`${activeSelectedDate}-${m.key}`)
                      return (
                        <div key={m.key} className="resident-selected-meal-row">
                          <span className="font-medium">{m.label}</span>
                          {rec ? (
                            <StatusBadge status={rec.status} label={STATUS_TEXT[rec.status] || rec.status} />
                          ) : (
                            <span className="mm-hint">No record</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              <section aria-labelledby="attendance-records-title">
                <SectionHeader id="attendance-records-title" title="Daily records" />
                {uniqueDates.length > 0 ? (
                  <div className="mm-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Breakfast</th>
                          <th>Lunch</th>
                          <th>Dinner</th>
                        </tr>
                      </thead>
                      <tbody>
                        {uniqueDates.map((dateStr) => (
                          <tr
                            key={dateStr}
                            className={dateStr === activeSelectedDate ? 'mm-today' : undefined}
                            onClick={() => setSelectedDate(dateStr)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td className="mm-num font-medium whitespace-nowrap">{dateStr}</td>
                            {MEAL_TYPES.map((m) => {
                              const rec = lookup.get(`${dateStr}-${m.key}`)
                              return (
                                <td key={m.key}>
                                  {rec ? (
                                    <StatusBadge status={rec.status} label={STATUS_TEXT[rec.status] || rec.status} />
                                  ) : (
                                    <span className="mm-hint">—</span>
                                  )}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    icon={ClipboardCheck}
                    title="No attendance records for this month"
                    description="Records appear once you mark meals or attendance is recorded for this month."
                  />
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </PageContainer>
  )
}
