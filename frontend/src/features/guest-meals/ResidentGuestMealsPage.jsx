import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Decimal from 'decimal.js'
import { Coffee, Moon, Sun, Users } from 'lucide-react'
import { cancelGuestMeal, createGuestMeal, getGuestMealConfig, listOwnGuestMeals } from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatCard from '../../components/common/StatCard.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import Money, { formatMoney } from '../../components/common/Money.jsx'
import { ConfirmDialog } from '../../components/common/dialogs.jsx'
import { AlertBanner, CardSkeleton, LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Button, FormField, Input, Select, Textarea } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-guest-meals.css'

const todayIso = () => new Date().toISOString().slice(0, 10)

function formatMealType(mealType) {
  return mealType.charAt(0).toUpperCase() + mealType.slice(1)
}

export function ResidentGuestMealsPage() {
  const queryClient = useQueryClient()

  const [statusFilter, setStatusFilter] = useState('')
  const [mealTypeFilter, setMealTypeFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [cancelId, setCancelId] = useState(null)

  const [requestForm, setRequestForm] = useState({
    date: todayIso(),
    mealType: 'lunch',
    guestCount: 1,
    notes: '',
  })

  const configQuery = useQuery({
    queryKey: ['guest-meals', 'config'],
    queryFn: getGuestMealConfig,
  })

  const requestsQuery = useQuery({
    queryKey: ['guest-meals', 'own', statusFilter, mealTypeFilter, dateFilter],
    queryFn: () =>
      listOwnGuestMeals({
        status: statusFilter || undefined,
        mealType: mealTypeFilter || undefined,
        date: dateFilter || undefined,
        limit: 100,
      }),
  })

  const createMutation = useMutation({
    mutationFn: createGuestMeal,
    onSuccess: async () => {
      setRequestForm((current) => ({ ...current, guestCount: 1, notes: '' }))
      await queryClient.invalidateQueries({ queryKey: ['guest-meals'] })
      toast.success('Guest meal request submitted')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: cancelGuestMeal,
    onSuccess: async () => {
      setCancelId(null)
      await queryClient.invalidateQueries({ queryKey: ['guest-meals'] })
      toast.success('Guest meal request cancelled')
    },
  })

  const config = configQuery.data
  const activeMealRate = config ? config[`${requestForm.mealType}Rate`] : null
  const guestCountNum = Math.max(1, Number(requestForm.guestCount) || 1)
  const estimatedTotal =
    activeMealRate !== null && activeMealRate !== undefined
      ? new Decimal(activeMealRate).mul(guestCountNum).toFixed(2)
      : null

  const requests = requestsQuery.data?.data?.guestMeals ?? []
  const hasFilters = Boolean(statusFilter || mealTypeFilter || dateFilter)

  return (
    <PageContainer>
      <PageHeader
        title="Guest Meals"
        description="Request meals for visitors separately from your own attendance and track approvals."
      />

      {/* Rate cards */}
      <section aria-labelledby="guest-rates-heading">
        <SectionHeader id="guest-rates-heading" title="Current guest meal tariffs" />
        {configQuery.isLoading && (
          <div className="mm-stat-grid mm-stat-grid-3">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
        )}
        {configQuery.error && (
          <AlertBanner tone="danger" title="Guest meal tariffs unavailable">
            {getApiErrorMessage(configQuery.error)}
          </AlertBanner>
        )}
        {!configQuery.isLoading && !configQuery.error && config && (
          <div className="mm-stat-grid mm-stat-grid-3">
            <StatCard
              label="Breakfast rate"
              value={formatMoney(config.breakfastRate)}
              note="Per guest meal"
              tone="success"
              icon={Coffee}
            />
            <StatCard
              label="Lunch rate"
              value={formatMoney(config.lunchRate)}
              note="Per guest meal"
              tone="warning"
              icon={Sun}
            />
            <StatCard
              label="Dinner rate"
              value={formatMoney(config.dinnerRate)}
              note="Per guest meal"
              tone="info"
              icon={Moon}
            />
          </div>
        )}
      </section>

      {/* Request form */}
      <form
        className="mm-card mm-form-section"
        onSubmit={(event) => {
          event.preventDefault()
          createMutation.mutate({
            date: requestForm.date,
            mealType: requestForm.mealType,
            guestCount: Number(requestForm.guestCount),
            notes: requestForm.notes.trim() || undefined,
          })
        }}
      >
        <div className="mm-form-section-head">
          <h2>Request guest meals</h2>
          <p>Approved guest meal charges are added to your monthly bill.</p>
        </div>

        {createMutation.error && (
          <AlertBanner tone="danger" title="Could not submit request">
            {getApiErrorMessage(createMutation.error)}
          </AlertBanner>
        )}

        <div className="mm-form-section-body">
          <div className="mm-form-row-3">
            <FormField label="Required date" htmlFor="gm-date" required>
              <Input
                id="gm-date"
                type="date"
                value={requestForm.date}
                onChange={(event) =>
                  setRequestForm((curr) => ({ ...curr, date: event.target.value }))
                }
                required
              />
            </FormField>

            <FormField label="Meal type" htmlFor="gm-meal" required>
              <Select
                id="gm-meal"
                value={requestForm.mealType}
                onChange={(event) =>
                  setRequestForm((curr) => ({ ...curr, mealType: event.target.value }))
                }
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </Select>
            </FormField>

            <FormField label="Guest count" htmlFor="gm-count" required>
              <Input
                id="gm-count"
                type="number"
                min={1}
                max={20}
                value={requestForm.guestCount}
                onChange={(event) =>
                  setRequestForm((curr) => ({ ...curr, guestCount: event.target.value }))
                }
                required
              />
            </FormField>
          </div>

          <FormField label="Notes (optional)" htmlFor="gm-notes">
            <Textarea
              id="gm-notes"
              rows={2}
              maxLength={500}
              value={requestForm.notes}
              onChange={(event) =>
                setRequestForm((curr) => ({ ...curr, notes: event.target.value }))
              }
              placeholder="Guest arrival details or dietary note"
            />
          </FormField>
        </div>

        <div className="resident-guest-submit-bar">
          <div className="resident-guest-estimate">
            {estimatedTotal !== null ? (
              <>
                <span className="mm-hint">Estimated charge</span>
                <strong className="mm-num">
                  {formatMoney(estimatedTotal)}{' '}
                  <span className="mm-hint font-normal">
                    ({guestCountNum} × {formatMoney(activeMealRate)})
                  </span>
                </strong>
              </>
            ) : (
              <span className="mm-hint">Tariff unavailable — estimate cannot be calculated</span>
            )}
          </div>

          <LoadingButton
            className="mm-btn mm-btn-primary"
            type="submit"
            loading={createMutation.isPending}
            loadingText="Submitting…"
            disabled={createMutation.isPending || !requestForm.date || !config}
          >
            Submit request
          </LoadingButton>
        </div>
      </form>

      {/* Request history */}
      <section aria-labelledby="guest-history-heading">
        <SectionHeader
          id="guest-history-heading"
          title="Request history"
          actions={
            <div className="resident-guest-filters">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </Select>
              <Select
                aria-label="Filter by meal type"
                value={mealTypeFilter}
                onChange={(event) => setMealTypeFilter(event.target.value)}
              >
                <option value="">All meals</option>
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </Select>
              <Input
                type="date"
                aria-label="Filter by date"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
              />
            </div>
          }
        />

        {cancelMutation.error && (
          <div className="mb-3">
            <AlertBanner tone="danger" title="Could not cancel request">
              {getApiErrorMessage(cancelMutation.error)}
            </AlertBanner>
          </div>
        )}

        {requestsQuery.isLoading && <TableSkeleton rows={5} cols={5} label="Loading guest meal requests…" />}

        {requestsQuery.error && (
          <EmptyState
            variant="error"
            title="Could not load guest meal requests"
            description={getApiErrorMessage(requestsQuery.error)}
            action={<Button variant="outline" size="sm" onClick={() => requestsQuery.refetch()}>Retry</Button>}
          />
        )}

        {!requestsQuery.isLoading && !requestsQuery.error && requests.length === 0 && (
          <EmptyState
            icon={Users}
            variant={hasFilters ? 'filtered' : 'empty'}
            title={hasFilters ? 'No matching guest meal requests' : 'No guest meal requests yet'}
            description={
              hasFilters
                ? 'Clear your filters to see all guest meal requests.'
                : 'Your submitted guest meal bookings will appear here.'
            }
            action={
              hasFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatusFilter('')
                    setMealTypeFilter('')
                    setDateFilter('')
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        )}

        {!requestsQuery.isLoading && !requestsQuery.error && requests.length > 0 && (
          <ul className="resident-guest-list">
            {requests.map((item) => (
              <li key={item.id} className="mm-card resident-guest-item">
                <div className="min-w-0">
                  <div className="resident-guest-item-head">
                    <h3 className="mm-card-title">
                      {item.date} · {formatMealType(item.mealType)}
                    </h3>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="resident-guest-item-meta mm-num">
                    <span>Guests: {item.guestCount}</span>
                    <span>Rate: <Money value={item.unitRate} /></span>
                    <strong>Total: <Money value={item.totalCharge} /></strong>
                  </div>
                  {item.notes && <p className="resident-guest-note">Note: {item.notes}</p>}
                  {item.rejectionReason && (
                    <p className="resident-guest-rejection">
                      Rejection reason: {item.rejectionReason}
                    </p>
                  )}
                </div>

                {item.status === 'PENDING' && (
                  <div className="resident-guest-actions">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        cancelMutation.reset()
                        setCancelId(item.id)
                      }}
                    >
                      Cancel request
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(cancelId)}
        title="Cancel guest meal request?"
        description="This pending guest meal request will be cancelled and will not be billed."
        confirmLabel="Cancel request"
        cancelLabel="Keep request"
        loading={cancelMutation.isPending}
        onClose={() => setCancelId(null)}
        onConfirm={() => cancelMutation.mutate(cancelId)}
      />
    </PageContainer>
  )
}
