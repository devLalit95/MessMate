import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, ChevronLeft, ChevronRight, Utensils } from 'lucide-react'
import { cancelAttendance, listMeals, listOwnAttendance, markAttendance } from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import MealTicketCard from '../../components/domain/MealTicketCard.jsx'
import { CutoffCountdown } from '../../components/domain/kitchen.jsx'
import { AlertBanner, CardSkeleton, TableSkeleton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { Button, IconButton, Input } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-meals.css'

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner']

function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function addDays(dateStr, days) {
  const result = new Date(`${dateStr}T12:00:00`)
  result.setDate(result.getDate() + days)
  return dateString(result)
}

function startOfWeekMonday(dateStr) {
  const d = new Date(`${dateStr}T12:00:00`)
  const day = d.getDay()
  const diff = (day + 6) % 7
  d.setDate(d.getDate() - diff)
  return dateString(d)
}

export function ResidentMealsPage() {
  const [now, setNow] = useState(() => Date.now())
  const today = dateString(new Date(now))
  const [weekStart, setWeekStart] = useState(() => startOfWeekMonday(dateString(new Date())))
  const [pendingMealId, setPendingMealId] = useState(null)
  const queryClient = useQueryClient()

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const weekEnd = addDays(weekStart, 6)

  const weekMealsQuery = useQuery({
    queryKey: ['meals', 'resident-week', weekStart],
    queryFn: () => listMeals({ dateFrom: weekStart, dateTo: weekEnd, status: 'PUBLISHED', limit: 100 }),
  })

  const todayMealsQuery = useQuery({
    queryKey: ['attendance', 'meals', today],
    queryFn: () => listMeals({ date: today, status: 'PUBLISHED', limit: 100 }),
  })

  const attendanceQuery = useQuery({
    queryKey: ['attendance', 'own', today],
    queryFn: () => listOwnAttendance({ date: today, limit: 100 }),
  })

  const mutation = useMutation({
    mutationFn: ({ mealId, present }) => (present ? cancelAttendance(mealId) : markAttendance(mealId)),
    onMutate: ({ mealId }) => {
      setPendingMealId(mealId)
    },
    onSuccess: async (_data, { present }) => {
      await queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] })
      toast.success(present ? 'Meal attendance cancelled' : 'Meal marked')
    },
    onSettled: () => {
      setPendingMealId(null)
    },
  })

  const records = new Map((attendanceQuery.data?.data?.attendance ?? []).map((item) => [item.mealId, item]))
  const todayTickets = [...(todayMealsQuery.data?.data?.meals ?? [])].sort(
    (a, b) => MEAL_TYPES.indexOf(a.mealType) - MEAL_TYPES.indexOf(b.mealType),
  )
  const weeklyMeals = weekMealsQuery.data?.data?.meals ?? []
  const weekDays = Array.from({ length: 7 }, (_, idx) => addDays(weekStart, idx))

  const weekRangeLabel = `${new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${weekStart}T12:00:00`))} – ${new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${weekEnd}T12:00:00`))}`

  return (
    <PageContainer>
      <PageHeader
        title="Meals & Menu"
        description="Mark today’s meals before cutoff and browse published weekly menus."
      />

      {/* Today's meals */}
      <section aria-labelledby="meals-today-heading">
        <SectionHeader
          id="meals-today-heading"
          title="Today’s meals"
          description={new Intl.DateTimeFormat('en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date(now))}
        />

        {mutation.error && (
          <div className="mb-3">
            <AlertBanner tone="danger" title="Could not update meal attendance">
              {getApiErrorMessage(mutation.error)}
            </AlertBanner>
          </div>
        )}

        {(todayMealsQuery.isLoading || attendanceQuery.isLoading) && (
          <div className="mm-meal-grid">
            <CardSkeleton lines={4} label="Loading breakfast…" />
            <CardSkeleton lines={4} label="Loading lunch…" />
            <CardSkeleton lines={4} label="Loading dinner…" />
          </div>
        )}

        {(todayMealsQuery.error || attendanceQuery.error) && (
          <EmptyState
            variant="error"
            title="Unable to load today’s meals"
            description={getApiErrorMessage(todayMealsQuery.error || attendanceQuery.error)}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  todayMealsQuery.refetch()
                  attendanceQuery.refetch()
                }}
              >
                Retry
              </Button>
            }
          />
        )}

        {!todayMealsQuery.isLoading && !attendanceQuery.isLoading && !todayMealsQuery.error && !attendanceQuery.error && (
          todayTickets.length > 0 ? (
            <div className="mm-meal-grid">
              {todayTickets.map((meal) => {
                const record = records.get(meal.id)
                const present = record?.status === 'PRESENT'
                const closed = !meal.attendanceCutoff || now >= Date.parse(meal.attendanceCutoff)
                return (
                  <MealTicketCard
                    key={meal.id}
                    kind={meal.mealType}
                    time={`${meal.startTime}–${meal.endTime}`}
                    items={meal.menuItems}
                    attending={present}
                    recordStatus={record?.status}
                    locked={closed}
                    loading={mutation.isPending && pendingMealId === meal.id}
                    cutoffLabel={!closed && <CutoffCountdown deadline={meal.attendanceCutoff} />}
                    onToggle={() => mutation.mutate({ mealId: meal.id, present })}
                  />
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={Utensils}
              title="No published meals for today"
              description="Today’s menu has not been published yet."
            />
          )
        )}
      </section>

      {/* Weekly menu */}
      <section aria-labelledby="meals-weekly-heading">
        <SectionHeader
          id="meals-weekly-heading"
          title="Weekly menu"
          description={weekRangeLabel}
          actions={
            <div className="resident-week-controls">
              <IconButton
                variant="outline"
                label="Previous week"
                onClick={() => setWeekStart(addDays(weekStart, -7))}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </IconButton>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWeekStart(startOfWeekMonday(today))}
              >
                This week
              </Button>
              <IconButton
                variant="outline"
                label="Next week"
                onClick={() => setWeekStart(addDays(weekStart, 7))}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </IconButton>
              <div className="resident-week-date-picker">
                <Input
                  type="date"
                  aria-label="Jump to week starting date"
                  value={weekStart}
                  onChange={(event) => {
                    if (event.target.value) setWeekStart(event.target.value)
                  }}
                />
              </div>
            </div>
          }
        />

        {weekMealsQuery.isLoading && <TableSkeleton rows={7} cols={4} label="Loading weekly menu…" />}

        {weekMealsQuery.error && (
          <EmptyState
            variant="error"
            title="Could not load weekly menu"
            description={getApiErrorMessage(weekMealsQuery.error)}
            action={<Button variant="outline" size="sm" onClick={() => weekMealsQuery.refetch()}>Retry</Button>}
          />
        )}

        {!weekMealsQuery.isLoading && !weekMealsQuery.error && weeklyMeals.length === 0 && (
          <EmptyState
            icon={Calendar}
            title="No menu published for this week"
            description={`No meals are scheduled between ${weekRangeLabel}.`}
            action={
              weekStart !== startOfWeekMonday(today) && (
                <Button variant="outline" size="sm" onClick={() => setWeekStart(startOfWeekMonday(today))}>
                  Back to current week
                </Button>
              )
            }
          />
        )}

        {!weekMealsQuery.isLoading && !weekMealsQuery.error && weeklyMeals.length > 0 && (
          <>
            {/* Desktop / tablet table */}
            <div className="mm-table resident-week-desktop">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '160px' }}>Day</th>
                    <th>Breakfast</th>
                    <th>Lunch</th>
                    <th>Dinner</th>
                  </tr>
                </thead>
                <tbody>
                  {weekDays.map((date) => {
                    const isToday = date === today
                    return (
                      <tr key={date} className={isToday ? 'mm-today' : undefined}>
                        <td>
                          <div className="resident-week-day-cell">
                            <span className="font-semibold">
                              {new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(
                                new Date(`${date}T12:00:00`),
                              )}
                            </span>
                            {isToday && <StatusBadge status="active" label="Today" />}
                          </div>
                        </td>
                        {MEAL_TYPES.map((type) => {
                          const meal = weeklyMeals.find((item) => item.date === date && item.mealType === type)
                          return (
                            <td key={type}>
                              {meal ? (
                                <div className="resident-week-cell">
                                  <span className="resident-week-items">{meal.menuItems.join(', ')}</span>
                                  <span className="resident-week-time mm-num">
                                    {meal.startTime}–{meal.endTime}
                                  </span>
                                </div>
                              ) : (
                                <span className="mm-hint">Not published</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card list (< 768px) */}
            <div className="resident-week-mobile">
              {weekDays.map((date) => {
                const isToday = date === today
                return (
                  <article
                    key={date}
                    className={`mm-card resident-week-mobile-card ${isToday ? 'resident-week-mobile-today' : ''}`}
                  >
                    <div className="resident-week-mobile-head">
                      <h3>
                        {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }).format(
                          new Date(`${date}T12:00:00`),
                        )}
                      </h3>
                      {isToday && <StatusBadge status="active" label="Today" />}
                    </div>
                    <dl className="resident-week-mobile-list">
                      {MEAL_TYPES.map((type) => {
                        const meal = weeklyMeals.find((item) => item.date === date && item.mealType === type)
                        return (
                          <div key={type} className="resident-week-mobile-row">
                            <dt>{type}</dt>
                            <dd>
                              {meal ? (
                                <>
                                  <span>{meal.menuItems.join(', ')}</span>
                                  <small className="mm-num">{meal.startTime}–{meal.endTime}</small>
                                </>
                              ) : (
                                <span className="mm-hint">Not published</span>
                              )}
                            </dd>
                          </div>
                        )
                      })}
                    </dl>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </section>
    </PageContainer>
  )
}
