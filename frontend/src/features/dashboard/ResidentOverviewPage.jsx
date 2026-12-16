import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Clock,
  ReceiptText,
  UserPlus,
  Utensils,
  Wrench,
} from 'lucide-react'
import {
  cancelAttendance,
  getOwnBalanceSummary,
  listMeals,
  listOwnAttendance,
  listOwnBills,
  listOwnGuestMeals,
  listOwnLeaves,
  listOwnNotifications,
  markAttendance,
} from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { useAuthStore } from '../auth/authStore.js'
import { PageContainer, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatCard from '../../components/common/StatCard.jsx'
import BillCard from '../../components/common/BillCard.jsx'
import MealTicketCard from '../../components/domain/MealTicketCard.jsx'
import { CutoffCountdown } from '../../components/domain/kitchen.jsx'
import { formatMoney } from '../../components/common/Money.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { AlertBanner, CardSkeleton } from '../../components/common/feedback.jsx'
import { Button } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-dashboard.css'

const MEAL_ORDER = ['breakfast', 'lunch', 'dinner']

function localDate() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildBillCardData(bill) {
  if (!bill) return null
  return {
    periodLabel: new Intl.DateTimeFormat('en-IN', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${bill.periodMonth}-01T00:00:00Z`)),
    dueLabel: bill.dueDate,
    status: bill.status,
    items: [
      { label: 'Room rent', amount: bill.roomRent },
      { label: 'Mess charges', amount: bill.messCharges },
      { label: 'Guest meals', amount: bill.guestMealCharges },
      ...(bill.additionalCharges || []).map((item, index) => ({
        label: item.name || `Charge ${index + 1}`,
        amount: item.amount,
      })),
      ...(bill.discount && bill.discount !== '0.00'
        ? [{ label: 'Discount', amount: `-${bill.discount}` }]
        : []),
    ],
    total: bill.totalPayable,
    paid: bill.amountPaid,
    balance: bill.outstandingBalance,
    percentPaid: bill.percentPaid,
  }
}

export function ResidentOverviewPage({ user: propUser }) {
  const storeUser = useAuthStore((state) => state.user)
  const user = propUser || storeUser
  const queryClient = useQueryClient()
  const [now, setNow] = useState(() => Date.now())
  const [actionError, setActionError] = useState('')
  const [pendingMealId, setPendingMealId] = useState(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const today = localDate()
  const currentMonth = today.slice(0, 7)
  const [yearNum, monthNum] = currentMonth.split('-').map(Number)
  const monthDays = new Date(yearNum, monthNum, 0).getDate()
  const monthStart = `${currentMonth}-01`
  const monthEnd = `${currentMonth}-${String(monthDays).padStart(2, '0')}`

  const mealsQuery = useQuery({
    queryKey: ['attendance', 'meals', today],
    queryFn: () => listMeals({ date: today, status: 'PUBLISHED', limit: 100 }),
  })

  const todayAttendanceQuery = useQuery({
    queryKey: ['attendance', 'own', today],
    queryFn: () => listOwnAttendance({ date: today, limit: 100 }),
  })

  const monthAttendanceQuery = useQuery({
    queryKey: ['attendance', 'own', 'month', currentMonth],
    queryFn: () => listOwnAttendance({ dateFrom: monthStart, dateTo: monthEnd, limit: 100 }),
  })

  const billsQuery = useQuery({
    queryKey: ['payments', 'bills', 'own', currentMonth],
    queryFn: () => listOwnBills({ periodMonth: currentMonth, limit: 10 }),
  })

  const anyBillQuery = useQuery({
    queryKey: ['payments', 'bills', 'own', 'any'],
    queryFn: () => listOwnBills({ limit: 1 }),
  })

  const balanceSummaryQuery = useQuery({
    queryKey: ['payments', 'bills', 'own', 'summary'],
    queryFn: getOwnBalanceSummary,
  })

  const pendingLeaveQuery = useQuery({
    queryKey: ['leave', 'own', 'PENDING'],
    queryFn: () => listOwnLeaves({ status: 'PENDING', limit: 100 }),
  })

  const pendingGuestMealsQuery = useQuery({
    queryKey: ['guest-meals', 'own', 'PENDING'],
    queryFn: () => listOwnGuestMeals({ status: 'PENDING', limit: 100 }),
  })

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'dashboard'],
    queryFn: () => listOwnNotifications({ limit: 4 }),
  })

  const toggleAttendanceMutation = useMutation({
    mutationFn: ({ mealId, cancel }) => (cancel ? cancelAttendance(mealId) : markAttendance(mealId)),
    onMutate: ({ mealId }) => {
      setPendingMealId(mealId)
      setActionError('')
    },
    onSuccess: async (_data, { cancel }) => {
      await queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] })
      toast.success(cancel ? 'Meal attendance cancelled' : 'Meal marked')
    },
    onError: (error) => {
      setActionError(getApiErrorMessage(error))
    },
    onSettled: () => {
      setPendingMealId(null)
    },
  })

  const hour = new Date(now).getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'Resident'
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(now))

  const todayMeals = [...(mealsQuery.data?.data?.meals ?? [])].sort(
    (a, b) => MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType),
  )
  const todayRecords = new Map(
    (todayAttendanceQuery.data?.data?.attendance ?? []).map((item) => [item.mealId, item]),
  )

  const monthRecords = monthAttendanceQuery.data?.data?.attendance ?? []
  const mealsMarkedThisMonth = monthRecords.filter((item) => item.status === 'PRESENT').length

  const summary = balanceSummaryQuery.data
  const bill = billsQuery.data?.data?.bills?.[0]
  const billCardData = buildBillCardData(bill)

  const pendingLeaveCount = pendingLeaveQuery.data?.data?.leaves?.length ?? 0
  const pendingGuestCount = pendingGuestMealsQuery.data?.data?.guestMeals?.length ?? 0
  const pendingRequestsLoading = pendingLeaveQuery.isLoading || pendingGuestMealsQuery.isLoading
  const pendingRequestsTotal = pendingLeaveCount + pendingGuestCount

  const unreadCount = notificationsQuery.data?.data?.unreadCount
  const recentNotifications = notificationsQuery.data?.data?.notifications ?? []

  const hasAnyBill = (anyBillQuery.data?.data?.bills?.length ?? 0) > 0
  let outstandingDisplay = '—'
  let outstandingNote = 'Loading billing status…'
  let outstandingTone = 'neutral'

  if (!balanceSummaryQuery.isLoading && !anyBillQuery.isLoading) {
    if (balanceSummaryQuery.error || anyBillQuery.error) {
      outstandingDisplay = 'Unavailable'
      outstandingNote = 'Could not load balance'
      outstandingTone = 'danger'
    } else if (!hasAnyBill) {
      outstandingDisplay = 'Not billed'
      outstandingNote = 'No bills generated yet'
      outstandingTone = 'neutral'
    } else if (summary) {
      outstandingDisplay = formatMoney(summary.outstandingBalance)
      const isClear = summary.outstandingBalance === '0.00'
      outstandingNote = isClear ? 'All bills settled' : `Across ${summary.billCount} unpaid bill${summary.billCount === 1 ? '' : 's'}`
      outstandingTone = isClear ? 'success' : 'warning'
    }
  }

  return (
    <PageContainer className="resident-overview">
      <header className="resident-overview-hero">
        <div>
          <h1 className="mm-welcome-heading">
            {greeting}, {firstName}
          </h1>
          <p className="resident-overview-date">{dateLabel}</p>
        </div>
        <div className="resident-overview-hero-actions">
          <Button as={Link} to="/meals" variant="outline" size="sm">
            <Utensils size={15} aria-hidden="true" />
            <span>Weekly menu</span>
          </Button>
          <Button as={Link} to="/leave" variant="primary" size="sm">
            <CalendarDays size={15} aria-hidden="true" />
            <span>Apply for leave</span>
          </Button>
        </div>
      </header>

      {/* Summary metrics */}
      <section aria-label="Monthly summary">
        <div className="mm-stat-grid mm-stat-grid-4">
          <StatCard
            label="Meals marked"
            value={monthAttendanceQuery.isLoading ? '…' : monthAttendanceQuery.error ? '—' : mealsMarkedThisMonth}
            note={new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(now))}
            tone="success"
            icon={Utensils}
          />
          <StatCard
            label="Outstanding balance"
            value={balanceSummaryQuery.isLoading ? '…' : outstandingDisplay}
            note={outstandingNote}
            tone={outstandingTone}
            icon={ReceiptText}
          />
          <StatCard
            label="Pending requests"
            value={pendingRequestsLoading ? '…' : pendingRequestsTotal}
            note={`${pendingLeaveCount} leave · ${pendingGuestCount} guest meal`}
            tone={pendingRequestsTotal > 0 ? 'info' : 'neutral'}
            icon={Clock}
          />
          <StatCard
            label="Unread updates"
            value={notificationsQuery.isLoading ? '…' : notificationsQuery.error ? '—' : (unreadCount ?? 0)}
            note={unreadCount > 0 ? 'Requires your attention' : 'You are up to date'}
            tone={unreadCount > 0 ? 'warning' : 'neutral'}
            icon={Bell}
          />
        </div>
      </section>

      {/* Today's meals */}
      <section aria-labelledby="overview-today-meals">
        <SectionHeader
          id="overview-today-meals"
          title="Today’s meals"
          description="Mark or cancel attendance before each meal cutoff."
          actions={
            <Link to="/meals" className="resident-text-link">
              Full weekly menu <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        />

        {actionError && (
          <div className="mb-3">
            <AlertBanner tone="danger" title="Could not update meal attendance">
              {actionError}
            </AlertBanner>
          </div>
        )}

        {(mealsQuery.isLoading || todayAttendanceQuery.isLoading) && (
          <div className="mm-meal-grid">
            <CardSkeleton lines={4} label="Loading breakfast…" />
            <CardSkeleton lines={4} label="Loading lunch…" />
            <CardSkeleton lines={4} label="Loading dinner…" />
          </div>
        )}

        {(mealsQuery.error || todayAttendanceQuery.error) && (
          <EmptyState
            variant="error"
            title="Could not load today’s meals"
            description={getApiErrorMessage(mealsQuery.error || todayAttendanceQuery.error)}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  mealsQuery.refetch()
                  todayAttendanceQuery.refetch()
                }}
              >
                Retry
              </Button>
            }
          />
        )}

        {!mealsQuery.isLoading && !todayAttendanceQuery.isLoading && !mealsQuery.error && !todayAttendanceQuery.error && (
          todayMeals.length > 0 ? (
            <div className="mm-meal-grid">
              {todayMeals.map((meal) => {
                const record = todayRecords.get(meal.id)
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
                    loading={toggleAttendanceMutation.isPending && pendingMealId === meal.id}
                    cutoffLabel={!closed && <CutoffCountdown deadline={meal.attendanceCutoff} />}
                    onToggle={() => toggleAttendanceMutation.mutate({ mealId: meal.id, cancel: present })}
                  />
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={Utensils}
              title="No published meals for today"
              description="Check the weekly menu for upcoming schedules."
              action={
                <Button as={Link} to="/meals" variant="outline" size="sm">
                  View weekly menu
                </Button>
              }
            />
          )
        )}
      </section>

      {/* Current Bill + Recent Updates */}
      <div className="resident-overview-split">
        <section aria-labelledby="overview-bill-heading" className="min-w-0">
          <SectionHeader
            id="overview-bill-heading"
            title="Current bill summary"
            actions={
              <Link to="/payments" className="resident-text-link">
                Billing &amp; Payments <ArrowRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          {billsQuery.isLoading && <CardSkeleton lines={5} label="Loading current bill…" />}
          {billsQuery.error && (
            <EmptyState
              variant="error"
              title="Could not load current bill"
              description={getApiErrorMessage(billsQuery.error)}
              action={<Button variant="outline" size="sm" onClick={() => billsQuery.refetch()}>Retry</Button>}
            />
          )}
          {!billsQuery.isLoading && !billsQuery.error && (
            billCardData ? (
              <BillCard
                bill={billCardData}
                footer={
                  <div className="flex items-center justify-between gap-2">
                    <span className="mm-hint">Statement {bill.periodMonth}</span>
                    <Button as={Link} to="/payments" variant="outline" size="sm">
                      View details
                    </Button>
                  </div>
                }
              />
            ) : (
              <EmptyState
                icon={ReceiptText}
                title="No bill generated for this month"
                description="Once monthly billing is published by the administrator, your itemized statement will appear here."
                action={
                  <Button as={Link} to="/payments" variant="outline" size="sm">
                    View past bills
                  </Button>
                }
              />
            )
          )}
        </section>

        <section aria-labelledby="overview-updates-heading" className="min-w-0">
          <SectionHeader
            id="overview-updates-heading"
            title="Recent updates"
            actions={
              <Link to="/updates" className="resident-text-link">
                All updates <ArrowRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          <div className="mm-card">
            {notificationsQuery.isLoading && <CardSkeleton lines={4} label="Loading updates…" />}
            {notificationsQuery.error && (
              <EmptyState
                variant="error"
                title="Could not load updates"
                description={getApiErrorMessage(notificationsQuery.error)}
                action={<Button variant="outline" size="sm" onClick={() => notificationsQuery.refetch()}>Retry</Button>}
              />
            )}
            {!notificationsQuery.isLoading && !notificationsQuery.error && (
              recentNotifications.length > 0 ? (
                <ul className="resident-updates-list">
                  {recentNotifications.map((item) => (
                    <li key={item.id} className="resident-update-row" data-unread={!item.isRead}>
                      <span className="resident-update-dot" data-read={item.isRead} aria-hidden="true" />
                      <div className="resident-update-body">
                        <div className="resident-update-top">
                          <strong>{item.title}</strong>
                          {item.createdAt && (
                            <time dateTime={item.createdAt}>
                              {new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(item.createdAt))}
                            </time>
                          )}
                        </div>
                        <p>{item.message}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={Bell}
                  title="No updates yet"
                  description="Menu changes, payment reminders, and announcements will appear here."
                />
              )
            )}
          </div>
        </section>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="overview-quick-actions">
        <SectionHeader id="overview-quick-actions" title="Quick actions" />
        <div className="resident-quick-grid">
          {[
            {
              title: 'Apply for leave',
              description: 'Schedule time away from the hostel and mess.',
              to: '/leave',
              icon: CalendarDays,
            },
            {
              title: 'Request guest meal',
              description: 'Book meals for visiting family or friends.',
              to: '/guest-meals',
              icon: UserPlus,
            },
            {
              title: 'Report an issue',
              description: 'Submit a maintenance or room repair request.',
              to: '/complaints',
              icon: Wrench,
            },
          ].map(({ title, description, to, icon: Icon }) => (
            <Link key={to} to={to} className="mm-card resident-quick-card">
              <span className="resident-quick-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className="resident-quick-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ArrowRight size={16} className="resident-quick-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </PageContainer>
  )
}
