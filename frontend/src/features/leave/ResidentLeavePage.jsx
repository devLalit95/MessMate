import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Plus } from 'lucide-react'
import { cancelLeave, createLeave, listOwnLeaves } from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { ConfirmDialog, FormSheet } from '../../components/common/dialogs.jsx'
import { AlertBanner, TableSkeleton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Button, FormField, Input, Select, Textarea } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-leave.css'

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

function calculateInclusiveDays(startDate, endDate) {
  if (!startDate || !endDate || endDate < startDate) return null
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return null
  return Math.round((end - start) / 86_400_000) + 1
}

function formatDateRange(startDate, endDate) {
  const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const s = fmt.format(new Date(`${startDate}T00:00:00Z`))
  if (startDate === endDate) return s
  const e = fmt.format(new Date(`${endDate}T00:00:00Z`))
  return `${s} – ${e}`
}

export function ResidentLeavePage() {
  const queryClient = useQueryClient()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' })
  const [statusFilter, setStatusFilter] = useState('')
  const [cancelId, setCancelId] = useState(null)

  const query = useQuery({
    queryKey: ['leave', 'own', statusFilter],
    queryFn: () => listOwnLeaves({ status: statusFilter || undefined, limit: 100 }),
  })

  const createMutation = useMutation({
    mutationFn: createLeave,
    onSuccess: async () => {
      setForm({ startDate: '', endDate: '', reason: '' })
      setSheetOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['leave'] })
      toast.success('Leave request submitted')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: cancelLeave,
    onSuccess: async () => {
      setCancelId(null)
      await queryClient.invalidateQueries({ queryKey: ['leave'] })
      toast.success('Leave request cancelled')
    },
  })

  const setField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const invalidDates = Boolean(form.startDate && form.endDate && form.endDate < form.startDate)
  const durationDays = calculateInclusiveDays(form.startDate, form.endDate)
  const leaves = query.data?.data?.leaves ?? []
  const canSubmit = !createMutation.isPending && !invalidDates && Boolean(form.startDate && form.endDate) && form.reason.trim().length >= 5

  return (
    <PageContainer>
      <PageHeader
        title="Leave Requests"
        description="Plan time away from the mess and track request approvals."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              createMutation.reset()
              setSheetOpen(true)
            }}
          >
            <Plus size={16} aria-hidden="true" />
            <span>New leave request</span>
          </Button>
        }
      />

      <AlertBanner tone="info" title="Leave & attendance policy">
        Approved leave is automatically reflected in your meal attendance for those dates. Contact the administrator regarding any billing adjustments.
      </AlertBanner>

      <section aria-labelledby="leave-history-title">
        <SectionHeader
          id="leave-history-title"
          title="Request history"
          description={leaves.length > 0 ? `${leaves.length} request${leaves.length === 1 ? '' : 's'} shown` : undefined}
          actions={
            <div className="resident-leave-filter">
              <Select
                aria-label="Filter leave requests by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        {cancelMutation.error && (
          <div className="mb-3">
            <AlertBanner tone="danger" title="Could not cancel leave request">
              {getApiErrorMessage(cancelMutation.error)}
            </AlertBanner>
          </div>
        )}

        {query.isLoading && <TableSkeleton rows={5} cols={4} label="Loading leave requests…" />}

        {query.error && (
          <EmptyState
            variant="error"
            title="Could not load leave requests"
            description={getApiErrorMessage(query.error)}
            action={<Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button>}
          />
        )}

        {!query.isLoading && !query.error && leaves.length === 0 && (
          <EmptyState
            icon={CalendarDays}
            variant={statusFilter ? 'filtered' : 'empty'}
            title={statusFilter ? 'No matching leave requests' : 'No leave requests yet'}
            description={
              statusFilter
                ? 'Try selecting another status filter to see your other applications.'
                : 'Submit a leave request whenever you will be away from the property.'
            }
            action={
              statusFilter ? (
                <Button variant="outline" size="sm" onClick={() => setStatusFilter('')}>
                  Clear filter
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => setSheetOpen(true)}>
                  New leave request
                </Button>
              )
            }
          />
        )}

        {!query.isLoading && !query.error && leaves.length > 0 && (
          <>
            {/* Desktop table */}
            <div className="mm-table resident-leave-desktop">
              <table>
                <thead>
                  <tr>
                    <th>Dates</th>
                    <th>Duration</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th className="mm-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((leave) => {
                    const days = calculateInclusiveDays(leave.startDate, leave.endDate)
                    return (
                      <tr key={leave.id}>
                        <td className="whitespace-nowrap font-medium">
                          {formatDateRange(leave.startDate, leave.endDate)}
                        </td>
                        <td className="mm-num whitespace-nowrap">
                          {days ? `${days} day${days === 1 ? '' : 's'}` : '—'}
                        </td>
                        <td>
                          <p className="m-0">{leave.reason}</p>
                          {leave.rejectionReason && (
                            <p className="mt-1 mb-0 text-xs text-danger-ink">
                              Rejection note: {leave.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={leave.status} />
                        </td>
                        <td className="mm-right">
                          {leave.status === 'PENDING' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                cancelMutation.reset()
                                setCancelId(leave.id)
                              }}
                            >
                              Cancel
                            </Button>
                          ) : (
                            <span className="mm-hint">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <div className="resident-leave-mobile">
              {leaves.map((leave) => {
                const days = calculateInclusiveDays(leave.startDate, leave.endDate)
                return (
                  <article key={leave.id} className="mm-card resident-leave-mobile-card">
                    <div className="resident-leave-mobile-head">
                      <div>
                        <strong className="text-[14px] font-semibold">
                          {formatDateRange(leave.startDate, leave.endDate)}
                        </strong>
                        {days && (
                          <span className="block mm-hint mm-num">
                            {days} day{days === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                      <StatusBadge status={leave.status} />
                    </div>
                    <p className="m-0 text-[13.5px] text-foreground">{leave.reason}</p>
                    {leave.rejectionReason && (
                      <p className="m-0 text-xs text-danger-ink">
                        Rejection note: {leave.rejectionReason}
                      </p>
                    )}
                    {leave.status === 'PENDING' && (
                      <div className="pt-2 border-t border-border flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            cancelMutation.reset()
                            setCancelId(leave.id)
                          }}
                        >
                          Cancel request
                        </Button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </>
        )}
      </section>

      <FormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="New leave request"
        submitLabel="Submit request"
        loading={createMutation.isPending}
        onSubmit={() => {
          if (canSubmit) createMutation.mutate(form)
        }}
      >
        {createMutation.error && (
          <AlertBanner tone="danger" title="Could not submit request">
            {getApiErrorMessage(createMutation.error)}
          </AlertBanner>
        )}

        <div className="mm-form-row-2">
          <FormField label="Start date" htmlFor="leave-start" required>
            <Input
              id="leave-start"
              type="date"
              name="startDate"
              value={form.startDate}
              onChange={setField}
              required
            />
          </FormField>

          <FormField
            label="End date"
            htmlFor="leave-end"
            required
            error={invalidDates ? 'End date cannot be before start date.' : undefined}
          >
            <Input
              id="leave-end"
              type="date"
              name="endDate"
              value={form.endDate}
              min={form.startDate || undefined}
              invalid={invalidDates}
              onChange={setField}
              required
            />
          </FormField>
        </div>

        {durationDays && (
          <div className="resident-leave-duration" role="status">
            <span>Duration:</span>
            <strong className="mm-num">
              {durationDays} day{durationDays === 1 ? '' : 's'}
            </strong>
          </div>
        )}

        <FormField
          label="Reason"
          htmlFor="leave-reason"
          required
          hint="Minimum 5 characters. Briefly describe your reason for leave."
        >
          <Textarea
            id="leave-reason"
            name="reason"
            rows={4}
            placeholder="Visiting home, travel, or personal reason"
            minLength={5}
            maxLength={500}
            value={form.reason}
            onChange={setField}
            required
          />
        </FormField>
      </FormSheet>

      <ConfirmDialog
        open={Boolean(cancelId)}
        title="Cancel leave request?"
        description="Your pending leave request will be withdrawn and meal attendance rules will remain unchanged."
        confirmLabel="Cancel request"
        cancelLabel="Keep request"
        loading={cancelMutation.isPending}
        onClose={() => setCancelId(null)}
        onConfirm={() => cancelMutation.mutate(cancelId)}
      />
    </PageContainer>
  )
}
