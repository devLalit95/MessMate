import { LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Decimal from 'decimal.js';
import {
  approveGuestMeal,
  cancelGuestMeal,
  createGuestMeal,
  getDailyGuestMealCounts,
  getGuestMealConfig,
  getGuestMealReport,
  listGuestMeals,
  listOwnGuestMeals,
  rejectGuestMeal,
  updateGuestMealConfig,
} from '../auth/api.js';
import { useAuthStore } from '../auth/authStore.js';
import { getApiErrorMessage } from '../auth/errors.js';
import './guestMeals.css';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMealType(mealType) {
  return mealType.charAt(0).toUpperCase() + mealType.slice(1);
}

export function GuestMealPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [mealTypeFilter, setMealTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [requestForm, setRequestForm] = useState({
    date: todayIso(),
    mealType: 'lunch',
    guestCount: 1,
    notes: '',
  });

  const [rateDraft, setRateDraft] = useState(null);
  const [dailyDate, setDailyDate] = useState(todayIso());
  const [reportMonth, setReportMonth] = useState(currentMonth());
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const configQuery = useQuery({
    queryKey: ['guest-meals', 'config'],
    queryFn: getGuestMealConfig,
  });

  const requestsQuery = useQuery({
    queryKey: [
      'guest-meals',
      isAdmin ? 'admin' : 'own',
      statusFilter,
      mealTypeFilter,
      dateFilter,
    ],
    queryFn: () => {
      const params = {
        status: statusFilter || undefined,
        mealType: mealTypeFilter || undefined,
        date: dateFilter || undefined,
        limit: 100,
      };
      return isAdmin ? listGuestMeals(params) : listOwnGuestMeals(params);
    },
  });

  const dailyCountsQuery = useQuery({
    queryKey: ['guest-meals', 'daily-counts', dailyDate],
    queryFn: () => getDailyGuestMealCounts({ date: dailyDate || undefined }),
    enabled: isAdmin,
  });

  const reportQuery = useQuery({
    queryKey: ['guest-meals', 'reports', reportMonth],
    queryFn: () => getGuestMealReport({ periodMonth: reportMonth || undefined }),
    enabled: isAdmin,
  });

  const refreshGuestMeals = async () => {
    await queryClient.invalidateQueries({ queryKey: ['guest-meals'] });
  };

  const configMutation = useMutation({
    mutationFn: updateGuestMealConfig,
    onSuccess: async () => {
      setRateDraft(null);
      setActionError('');
      setActionSuccess('Guest meal charges updated.');
      await refreshGuestMeals();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const createMutation = useMutation({
    mutationFn: createGuestMeal,
    onSuccess: async () => {
      setRequestForm((current) => ({ ...current, guestCount: 1, notes: '' }));
      setActionError('');
      setActionSuccess('Guest meal request submitted.');
      await refreshGuestMeals();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: cancelGuestMeal,
    onSuccess: async () => {
      setActionError('');
      setActionSuccess('Guest meal request cancelled.');
      await refreshGuestMeals();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const approveMutation = useMutation({
    mutationFn: approveGuestMeal,
    onSuccess: async () => {
      setActionError('');
      setActionSuccess('Guest meal request approved.');
      await refreshGuestMeals();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ guestMealId, reason }) => rejectGuestMeal(guestMealId, reason),
    onSuccess: async () => {
      setRejecting(null);
      setRejectionReason('');
      setActionError('');
      setActionSuccess('Guest meal request rejected.');
      await refreshGuestMeals();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const config = configQuery.data ?? {
    breakfastRate: '0.00',
    lunchRate: '0.00',
    dinnerRate: '0.00',
  };
  const rateValues = rateDraft ?? {
    breakfastRate: config.breakfastRate,
    lunchRate: config.lunchRate,
    dinnerRate: config.dinnerRate,
  };
  const requests = requestsQuery.data?.data.guestMeals ?? [];
  const dailyTotals = dailyCountsQuery.data?.totals;
  const report = reportQuery.data;

  const activeMealRate = config[`${requestForm.mealType}Rate`] || '0.00';
  const estimatedTotal = new Decimal(activeMealRate)
    .mul(Math.max(1, Number(requestForm.guestCount) || 1))
    .toFixed(2);

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <Link className="button button-secondary" to="/app">Dashboard</Link>
      </header>

      <section className="content-panel guest-meal-page">
        <div className="guest-meal-heading">
          <p className="eyebrow">{isAdmin ? 'Administration' : 'My account'}</p>
          <h1>{isAdmin ? 'Guest meal management' : 'Guest meal requests'}</h1>
          <p className="muted-copy">
            {isAdmin
              ? 'Configure guest meal rates, review requests, and track daily kitchen counts and monthly charges.'
              : 'Request guest meals separately from your regular meal attendance and track approval status.'}
          </p>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {actionSuccess && <p className="guest-meal-success" role="status">{actionSuccess}</p>}

        {!isAdmin && (
          <>
            <div className="guest-meal-panel">
              <div>
                <p className="eyebrow">Current rates</p>
                <h2>Guest meal charges</h2>
              </div>
              <dl className="guest-meal-rates">
                <div>
                  <dt>Breakfast</dt>
                  <dd>₹{config.breakfastRate}</dd>
                </div>
                <div>
                  <dt>Lunch</dt>
                  <dd>₹{config.lunchRate}</dd>
                </div>
                <div>
                  <dt>Dinner</dt>
                  <dd>₹{config.dinnerRate}</dd>
                </div>
              </dl>
            </div>

            <form
              className="guest-meal-panel"
              onSubmit={(event) => {
                event.preventDefault();
                createMutation.mutate({
                  date: requestForm.date,
                  mealType: requestForm.mealType,
                  guestCount: Number(requestForm.guestCount),
                  notes: requestForm.notes.trim() || undefined,
                });
              }}
            >
              <div>
                <p className="eyebrow">New request</p>
                <h2>Request guest meals</h2>
              </div>
              <div className="guest-meal-grid">
                <label className="field">
                  <span>Required date</span>
                  <input
                    type="date"
                    value={requestForm.date}
                    onChange={(event) =>
                      setRequestForm((current) => ({ ...current, date: event.target.value }))
                    }
                    required
                  />
                </label>
                <label className="field">
                  <span>Meal type</span>
                  <select
                    value={requestForm.mealType}
                    onChange={(event) =>
                      setRequestForm((current) => ({ ...current, mealType: event.target.value }))
                    }
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                  </select>
                </label>
                <label className="field">
                  <span>Guest count</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={requestForm.guestCount}
                    onChange={(event) =>
                      setRequestForm((current) => ({
                        ...current,
                        guestCount: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label className="field guest-meal-notes-field">
                  <span>Notes (optional)</span>
                  <textarea
                    rows="2"
                    maxLength="500"
                    value={requestForm.notes}
                    onChange={(event) =>
                      setRequestForm((current) => ({ ...current, notes: event.target.value }))
                    }
                    placeholder="Guest arrival details or dietary note"
                  />
                </label>
              </div>
              <p className="guest-meal-estimate">
                Estimated charge: ₹{estimatedTotal} ({requestForm.guestCount} × ₹{activeMealRate})
              </p>
              <LoadingButton loading={createMutation.isPending} loadingText="Submitting…"
                className="button button-primary"
                disabled={createMutation.isPending || !requestForm.date}
                type="submit"
              >
                Submit request
              </LoadingButton>
            </form>
          </>
        )}

        {isAdmin && (
          <>
            <form
              className="guest-meal-panel"
              onSubmit={(event) => {
                event.preventDefault();
                configMutation.mutate({
                  breakfastRate: new Decimal(rateValues.breakfastRate || '0').toFixed(2),
                  lunchRate: new Decimal(rateValues.lunchRate || '0').toFixed(2),
                  dinnerRate: new Decimal(rateValues.dinnerRate || '0').toFixed(2),
                });
              }}
            >
              <div>
                <p className="eyebrow">Pricing configuration</p>
                <h2>Guest meal charges (INR)</h2>
              </div>
              <div className="guest-meal-grid">
                <label className="field">
                  <span>Breakfast rate</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rateValues.breakfastRate}
                    onChange={(event) =>
                      setRateDraft({ ...rateValues, breakfastRate: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="field">
                  <span>Lunch rate</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rateValues.lunchRate}
                    onChange={(event) =>
                      setRateDraft({ ...rateValues, lunchRate: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="field">
                  <span>Dinner rate</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rateValues.dinnerRate}
                    onChange={(event) =>
                      setRateDraft({ ...rateValues, dinnerRate: event.target.value })
                    }
                    required
                  />
                </label>
              </div>
              <LoadingButton loading={configMutation.isPending} loadingText="Saving…"
                className="button button-primary"
                disabled={configMutation.isPending}
                type="submit"
              >
                Save charges
              </LoadingButton>
            </form>

            <div className="guest-meal-panel">
              <div className="guest-meal-card-heading">
                <div>
                  <p className="eyebrow">Kitchen planning</p>
                  <h2>Daily guest meal counts</h2>
                </div>
                <label className="field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={dailyDate}
                    onChange={(event) => setDailyDate(event.target.value)}
                  />
                </label>
              </div>
              {dailyCountsQuery.isLoading && <TableSkeleton label="Loading daily counts…" />}
              {dailyTotals && (
                <dl className="guest-meal-stats-grid">
                  <div className="guest-meal-stat-card">
                    <dt>Approved guests</dt>
                    <dd>{dailyTotals.approvedGuests}</dd>
                  </div>
                  <div className="guest-meal-stat-card">
                    <dt>Pending guests</dt>
                    <dd>{dailyTotals.pendingGuests}</dd>
                  </div>
                  <div className="guest-meal-stat-card">
                    <dt>Breakfast / Lunch</dt>
                    <dd>
                      {dailyTotals.byMealType.breakfast.approvedGuests} / {dailyTotals.byMealType.lunch.approvedGuests}
                    </dd>
                  </div>
                  <div className="guest-meal-stat-card">
                    <dt>Dinner (approved)</dt>
                    <dd>{dailyTotals.byMealType.dinner.approvedGuests}</dd>
                  </div>
                </dl>
              )}
            </div>

            <div className="guest-meal-panel">
              <div className="guest-meal-card-heading">
                <div>
                  <p className="eyebrow">Billing report</p>
                  <h2>Monthly guest meal summary</h2>
                </div>
                <label className="field">
                  <span>Period month</span>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(event) => setReportMonth(event.target.value)}
                  />
                </label>
              </div>
              {reportQuery.isLoading && <TableSkeleton label="Loading report…" />}
              {report && (
                <>
                  <dl className="guest-meal-stats-grid">
                    <div className="guest-meal-stat-card">
                      <dt>Approved requests</dt>
                      <dd>{report.summary.totalRequests}</dd>
                    </div>
                    <div className="guest-meal-stat-card">
                      <dt>Total guests</dt>
                      <dd>{report.summary.totalGuests}</dd>
                    </div>
                    <div className="guest-meal-stat-card">
                      <dt>Billable charges</dt>
                      <dd>₹{report.summary.totalCharges}</dd>
                    </div>
                    <div className="guest-meal-stat-card">
                      <dt>Residents billed</dt>
                      <dd>{report.byResident.length}</dd>
                    </div>
                  </dl>
                  {report.byResident.length > 0 && (
                    <div className="guest-meal-table-wrap">
                      <table className="guest-meal-table">
                        <thead>
                          <tr>
                            <th>Resident</th>
                            <th>Requests</th>
                            <th>Guests</th>
                            <th>Total charge</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.byResident.map((entry) => (
                            <tr key={entry.residentId}>
                              <td>{entry.residentName}</td>
                              <td>{entry.requests}</td>
                              <td>{entry.guests}</td>
                              <td>₹{entry.totalCharges}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        <div className="guest-meal-filters">
          <label className="field">
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label className="field">
            <span>Meal type</span>
            <select value={mealTypeFilter} onChange={(event) => setMealTypeFilter(event.target.value)}>
              <option value="">All meals</option>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
            </select>
          </label>
          <label className="field">
            <span>Date</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
            />
          </label>
        </div>

        {requestsQuery.isLoading && <TableSkeleton label="Loading guest meal requests…" />}
        {!requestsQuery.isLoading && requests.length === 0 && (
          <div className="empty-state">No guest meal requests match these filters.</div>
        )}
        {requests.length > 0 && (
          <ul className="guest-meal-list">
            {requests.map((item) => (
              <li className="guest-meal-card" key={item.id}>
                <div>
                  <div className="guest-meal-card-heading">
                    <div>
                      {isAdmin && item.residentName && <p className="eyebrow">{item.residentName}</p>}
                      <h3>{item.date} · {formatMealType(item.mealType)}</h3>
                    </div>
                    <span className={`status-badge status-${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>
                  </div>
                  <div className="guest-meal-meta">
                    <span>Guests: {item.guestCount}</span>
                    <span>Rate: ₹{item.unitRate}</span>
                    <strong>Total: ₹{item.totalCharge}</strong>
                  </div>
                  {item.notes && <p className="guest-meal-notes">Notes: {item.notes}</p>}
                  {item.rejectionReason && (
                    <p className="guest-meal-rejection">Rejection reason: {item.rejectionReason}</p>
                  )}
                </div>

                <div className="guest-meal-actions">
                  {!isAdmin && item.status === 'PENDING' && (
                    <LoadingButton
                      className="button button-secondary"
                      loading={cancelMutation.isPending && cancelMutation.variables === item.id}
                      loadingText="Cancelling…"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(item.id)}
                      type="button"
                    >
                      Cancel request
                    </LoadingButton>
                  )}
                  {isAdmin && item.status === 'PENDING' && (
                    <>
                      <LoadingButton
                        className="button button-primary"
                        loading={approveMutation.isPending && approveMutation.variables === item.id}
                        loadingText="Approving…"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(item.id)}
                        type="button"
                      >
                        Approve
                      </LoadingButton>
                      <button
                        className="button button-secondary"
                        onClick={() => setRejecting(item)}
                        type="button"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {rejecting && (
          <form
            className="leave-rejection-form"
            onSubmit={(event) => {
              event.preventDefault();
              rejectMutation.mutate({
                guestMealId: rejecting.id,
                reason: rejectionReason,
              });
            }}
          >
            <div>
              <p className="eyebrow">Reject guest meal</p>
              <h2>
                {rejecting.residentName || 'Resident'} · {rejecting.date} ({formatMealType(rejecting.mealType)})
              </h2>
            </div>
            <label className="field">
              <span>Rejection reason</span>
              <textarea
                rows="3"
                minLength="5"
                maxLength="500"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                required
              />
            </label>
            <div className="leave-rejection-actions">
              <button
                className="button button-secondary"
                onClick={() => {
                  setRejecting(null);
                  setRejectionReason('');
                }}
                type="button"
              >
                Cancel
              </button>
              <LoadingButton loading={rejectMutation.isPending} loadingText="Rejecting…"
                className="button button-primary"
                disabled={rejectMutation.isPending || rejectionReason.trim().length < 5}
                type="submit"
              >
                Confirm rejection
              </LoadingButton>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
