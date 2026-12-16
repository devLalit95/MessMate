import './attendance.css';
import { CardSkeleton, LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  cancelAttendance,
  correctAttendance,
  listAttendance,
  listMeals,
  listOwnAttendance,
  markAttendance,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import { useAuthStore } from '../auth/authStore.js';

function todayIso() {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function AttendancePage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [date, setDate] = useState(todayIso());

  const mealsQuery = useQuery({
    queryKey: ['attendance', 'meals', date],
    queryFn: () =>
      listMeals({
        date,
        ...(isAdmin ? {} : { status: 'PUBLISHED' }),
        limit: 100,
      }),
    enabled: !isAdmin,
  });

  const ownQuery = useQuery({
    queryKey: ['attendance', 'own', date],
    queryFn: () => listOwnAttendance({ date, limit: 100 }),
  });

  const adminQuery = useQuery({
    queryKey: ['attendance', 'admin', date],
    queryFn: () => listAttendance({ date, limit: 100 }),
    enabled: isAdmin,
  });

  const [correction, setCorrection] = useState(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [actionError, setActionError] = useState('');

  const markMutation = useMutation({
    mutationFn: markAttendance,
    onSuccess: async () => {
      setActionError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] }),
        queryClient.invalidateQueries({ queryKey: ['attendance', 'admin'] }),
      ]);
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelAttendance,
    onSuccess: async () => {
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['attendance', 'own'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const correctionMutation = useMutation({
    mutationFn: ({ attendanceId, status, reason }) =>
      correctAttendance(attendanceId, { status, reason }),
    onSuccess: async () => {
      setCorrection(null);
      setCorrectionReason('');
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['attendance', 'admin'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const meals = mealsQuery.data?.data.meals ?? [];
  const ownAttendance = ownQuery.data?.data.attendance ?? [];
  const adminRecords = adminQuery.data?.data.attendance ?? [];
  const summary = adminQuery.data?.data.summary;
  const ownByMeal = new Map(
    ownAttendance.map((attendance) => [attendance.mealId, attendance]),
  );

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <Link className="button button-secondary" to="/app">Dashboard</Link>
      </header>
      <section className="content-panel">
        <div className="attendance-page-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'Administration' : 'Dining'}</p>
            <h1>{isAdmin ? 'Meal attendance' : 'My meal attendance'}</h1>
            <p className="muted-copy">
              {isAdmin
                ? 'Review attendance and record corrected records.'
                : 'Mark or cancel your attendance before the meal cutoff.'}
            </p>
          </div>
          <label className="field attendance-date-field">
            <span>Date</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}

        {!isAdmin && (
          <>
            {mealsQuery.isLoading && <CardSkeleton label="Loading meals…" />}
            {meals.length === 0 && !mealsQuery.isLoading && (
              <div className="empty-state">No published meals are available for this date.</div>
            )}
            {meals.length > 0 && (
              <ul className="attendance-meal-list">
                {meals.map((meal) => {
                  const attendance = ownByMeal.get(meal.id);
                  const canCancel = attendance?.status === 'PRESENT';
                  return (
                    <li className="attendance-meal-card" key={meal.id}>
                      <div>
                        <p className="eyebrow">{meal.mealType}</p>
                        <h2>{meal.startTime}–{meal.endTime}</h2>
                      </div>
                      {attendance ? (
                        <div className="attendance-card-actions">
                          <span className={`status-badge status-${attendance.status.toLowerCase()}`}>
                            {attendance.status}
                          </span>
                          {canCancel && (
                            <LoadingButton
                              className="button button-secondary"
                              loading={cancelMutation.isPending && cancelMutation.variables === meal.id}
                              loadingText="Cancelling…"
                              disabled={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(meal.id)}
                              type="button"
                            >
                              Cancel
                            </LoadingButton>
                          )}
                        </div>
                      ) : (
                        <LoadingButton
                          className="button button-primary"
                          loading={markMutation.isPending && markMutation.variables === meal.id}
                          loadingText="Marking…"
                          disabled={markMutation.isPending}
                          onClick={() => markMutation.mutate(meal.id)}
                          type="button"
                        >
                          Mark present
                        </LoadingButton>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {isAdmin && (
          <>
            {summary && (
              <dl className="attendance-summary">
                <div><dt>Present</dt><dd>{summary.PRESENT}</dd></div>
                <div><dt>Absent</dt><dd>{summary.ABSENT}</dd></div>
                <div><dt>Cancelled</dt><dd>{summary.CANCELLED}</dd></div>
              </dl>
            )}
            {adminQuery.isLoading && <TableSkeleton label="Loading attendance…" />}
            {adminRecords.length === 0 && !adminQuery.isLoading && (
              <div className="empty-state">No attendance records exist for this date.</div>
            )}
            {adminRecords.length > 0 && (
              <ul className="attendance-admin-list">
                {adminRecords.map((attendance) => (
                  <li className="attendance-admin-card" key={attendance.id}>
                    <div>
                      <p className="eyebrow">{attendance.mealType}</p>
                      <h2>{attendance.residentName || 'Resident'}</h2>
                      <p className="muted-copy">{attendance.status} · {attendance.source}</p>
                      {attendance.correctionReason && (
                        <p className="attendance-reason">Reason: {attendance.correctionReason}</p>
                      )}
                    </div>
                    <button
                      className="button button-secondary"
                      onClick={() => setCorrection(attendance)}
                      type="button"
                    >
                      Correct
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {correction && (
              <form
                className="attendance-correction-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const status = event.currentTarget.elements.status.value;
                  correctionMutation.mutate({
                    attendanceId: correction.id,
                    status,
                    reason: correctionReason,
                  });
                }}
              >
                <h2>Correct attendance</h2>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={correction.status}>
                    <option value="PRESENT">Present</option>
                    <option value="ABSENT">Absent</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </label>
                <label className="field">
                  <span>Correction reason</span>
                  <textarea
                    rows="3"
                    value={correctionReason}
                    onChange={(event) => setCorrectionReason(event.target.value)}
                    minLength="5"
                    maxLength="500"
                    required
                  />
                </label>
                <div className="attendance-correction-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => setCorrection(null)}
                    type="button"
                  >
                    Cancel
                  </button>
                  <LoadingButton
                    className="button button-primary"
                    loading={correctionMutation.isPending}
                    loadingText="Saving…"
                    disabled={correctionMutation.isPending}
                    type="submit"
                  >
                    Save correction
                  </LoadingButton>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </main>
  );
}
