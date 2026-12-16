import './leave.css';
import { LoadingButton, TableSkeleton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  approveLeave,
  cancelLeave,
  createLeave,
  listLeaves,
  listOwnLeaves,
  rejectLeave,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import { useAuthStore } from '../auth/authStore.js';

export function LeavePage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [form, setForm] = useState({
    startDate: '',
    endDate: '',
    reason: '',
  });
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');

  const leaveQuery = useQuery({
    queryKey: ['leave', isAdmin ? 'admin' : 'own', status],
    queryFn: () =>
      isAdmin
        ? listLeaves({ status: status || undefined, limit: 100 })
        : listOwnLeaves({ status: status || undefined, limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: createLeave,
    onSuccess: async () => {
      setForm({ startDate: '', endDate: '', reason: '' });
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['leave'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelLeave,
    onSuccess: async () => {
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['leave'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const approveMutation = useMutation({
    mutationFn: approveLeave,
    onSuccess: async () => {
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['leave'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ leaveId, reason }) => rejectLeave(leaveId, reason),
    onSuccess: async () => {
      setRejecting(null);
      setRejectionReason('');
      setActionError('');
      await queryClient.invalidateQueries({ queryKey: ['leave'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const leaves = leaveQuery.data?.data.leaves ?? [];

  const setField = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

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
        <div className="leave-page-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'Administration' : 'My account'}</p>
            <h1>{isAdmin ? 'Leave requests' : 'Leave applications'}</h1>
            <p className="muted-copy">
              {isAdmin
                ? 'Review resident leave requests and maintain leave history.'
                : 'Submit leave requests and track their status.'}
            </p>
          </div>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}

        {!isAdmin && (
          <form
            className="leave-form"
            onSubmit={(event) => {
              event.preventDefault();
              createMutation.mutate(form);
            }}
          >
            <div>
              <p className="eyebrow">New request</p>
              <h2>Apply for leave</h2>
            </div>
            {form.endDate && form.endDate < form.startDate && (
              <p className="form-error" role="alert">
                End date cannot be before start date.
              </p>
            )}
            <div className="leave-form-grid">
              <label className="field">
                <span>Start date</span>
                <input
                  name="startDate"
                  type="date"
                  value={form.startDate}
                  onChange={setField}
                  required
                />
              </label>
              <label className="field">
                <span>End date</span>
                <input
                  name="endDate"
                  type="date"
                  value={form.endDate}
                  onChange={setField}
                  required
                />
              </label>
              <label className="field leave-reason-field">
                <span>Reason</span>
                <textarea
                  name="reason"
                  rows="3"
                  value={form.reason}
                  onChange={setField}
                  minLength="5"
                  maxLength="500"
                  required
                />
              </label>
            </div>
            <LoadingButton loading={createMutation.isPending} loadingText="Submitting…"
              className="button button-primary"
              disabled={
                createMutation.isPending ||
                !form.startDate ||
                !form.endDate ||
                form.endDate < form.startDate ||
                form.reason.trim().length < 5
              }
              type="submit"
            >
              Submit leave
            </LoadingButton>
          </form>
        )}

        <div className="leave-filters">
          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
        </div>

        {leaveQuery.isLoading && <TableSkeleton label="Loading leave requests…" />}
        {!leaveQuery.isLoading && leaves.length === 0 && (
          <div className="empty-state">No leave requests match this status.</div>
        )}
        {leaves.length > 0 && (
          <ul className="leave-list">
            {leaves.map((leave) => (
              <li className="leave-card" key={leave.id}>
                <div className="leave-card-main">
                  <div className="leave-card-heading">
                    <div>
                      {isAdmin && leave.residentName && <p className="eyebrow">{leave.residentName}</p>}
                      <h2>{leave.startDate}–{leave.endDate}</h2>
                    </div>
                    <span className={`status-badge status-${leave.status.toLowerCase()}`}>
                      {leave.status}
                    </span>
                  </div>
                  <p className="leave-reason">{leave.reason}</p>
                  {leave.rejectionReason && (
                    <p className="leave-rejection">Rejection reason: {leave.rejectionReason}</p>
                  )}
                </div>
                <div className="leave-actions">
                  {!isAdmin && leave.status === 'PENDING' && (
                    <LoadingButton
                      className="button button-secondary"
                      loading={cancelMutation.isPending && cancelMutation.variables === leave.id}
                      loadingText="Cancelling…"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(leave.id)}
                      type="button"
                    >
                      Cancel request
                    </LoadingButton>
                  )}
                  {isAdmin && leave.status === 'PENDING' && (
                    <>
                      <LoadingButton
                        className="button button-primary"
                        loading={approveMutation.isPending && approveMutation.variables === leave.id}
                        loadingText="Approving…"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(leave.id)}
                        type="button"
                      >
                        Approve
                      </LoadingButton>
                      <button
                        className="button button-secondary"
                        onClick={() => setRejecting(leave)}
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
                leaveId: rejecting.id,
                reason: rejectionReason,
              });
            }}
          >
            <h2>Reject leave request</h2>
            <label className="field">
              <span>Rejection reason</span>
              <textarea
                rows="3"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                minLength="5"
                maxLength="500"
                required
              />
            </label>
            <div className="leave-rejection-actions">
              <button
                className="button button-secondary"
                onClick={() => setRejecting(null)}
                type="button"
              >
                Cancel
              </button>
              <LoadingButton
                className="button button-primary"
                loading={rejectMutation.isPending}
                loadingText="Rejecting…"
                disabled={rejectMutation.isPending}
                type="submit"
              >
                Reject leave
              </LoadingButton>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
