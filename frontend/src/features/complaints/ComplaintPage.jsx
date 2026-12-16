import { CardSkeleton, InlineLoader, LoadingButton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createComplaint,
  downloadComplaintImage,
  getComplaint,
  listComplaints,
  listOwnComplaints,
  submitComplaintFeedback,
  updateComplaint,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import { useAuthStore } from '../auth/authStore.js';
import './complaints.css';

const categories = [
  ['ELECTRICAL', 'Electrical'],
  ['PLUMBING', 'Plumbing'],
  ['CLEANING', 'Cleaning'],
  ['FURNITURE', 'Furniture'],
  ['INTERNET', 'Internet'],
  ['WATER_SUPPLY', 'Water supply'],
  ['OTHER', 'Other'],
];
const statuses = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

function label(value) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ComplaintPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedId, setExpandedId] = useState('');
  const [category, setCategory] = useState('PLUMBING');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [adminForms, setAdminForms] = useState({});
  const [feedback, setFeedback] = useState({});
  const [actionError, setActionError] = useState('');

  const complaintQuery = useQuery({
    queryKey: ['complaints', isAdmin ? 'admin' : 'own', statusFilter],
    queryFn: () => {
      const params = { status: statusFilter || undefined, limit: 100 };
      return isAdmin ? listComplaints(params) : listOwnComplaints(params);
    },
  });
  const detailQuery = useQuery({
    queryKey: ['complaints', 'detail', expandedId],
    queryFn: () => getComplaint(expandedId),
    enabled: Boolean(expandedId),
  });

  const refreshComplaints = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['complaints'] }),
    ]);
  };
  const createMutation = useMutation({
    mutationFn: createComplaint,
    onSuccess: async () => {
      setCategory('PLUMBING');
      setDescription('');
      setImages([]);
      setImageInputKey((current) => current + 1);
      setActionError('');
      await refreshComplaints();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });
  const updateMutation = useMutation({
    mutationFn: ({ complaintId, details }) => updateComplaint(complaintId, details),
    onSuccess: async (_complaint, { complaintId }) => {
      setActionError('');
      setAdminForms((current) => {
        const next = { ...current };
        delete next[complaintId];
        return next;
      });
      await refreshComplaints();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });
  const feedbackMutation = useMutation({
    mutationFn: ({ complaintId, comment }) =>
      submitComplaintFeedback(complaintId, { comment }),
    onSuccess: async () => {
      setFeedback({});
      setActionError('');
      await refreshComplaints();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const complaints = complaintQuery.data?.data.complaints ?? [];
  const selectedComplaint = detailQuery.data;

  const downloadImage = async (complaintId, image) => {
    setActionError('');
    try {
      const file = await downloadComplaintImage(complaintId, image.id);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = image.originalName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setActionError(getApiErrorMessage(error));
    }
  };

  const ensureAdminForm = (complaint) => {
    setAdminForms((current) => {
      if (current[complaint.id]) {
        return current;
      }
      return {
        ...current,
        [complaint.id]: {
          status: complaint.status,
          priority: complaint.priority,
          assignedStaff: complaint.assignedStaff || '',
          resolutionNotes: complaint.resolutionNotes || '',
        },
      };
    });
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
      <section className="content-panel complaint-page">
        <div className="complaint-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'Administration' : 'My account'}</p>
            <h1>{isAdmin ? 'Maintenance complaints' : 'My complaints'}</h1>
            <p className="muted-copy">
              {isAdmin
                ? 'Review requests, set priorities, and track maintenance through resolution.'
                : 'Report a maintenance issue and follow its progress.'}
            </p>
          </div>
          <label className="field">
            <span>Filter by status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>{label(status)}</option>
              ))}
            </select>
          </label>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {complaintQuery.error && (
          <p className="form-error" role="alert">{getApiErrorMessage(complaintQuery.error)}</p>
        )}

        {!isAdmin && (
          <form
            className="complaint-form"
            onSubmit={(event) => {
              event.preventDefault();
              createMutation.mutate({ category, description, images });
            }}
          >
            <div>
              <p className="eyebrow">New request</p>
              <h2>Submit a complaint</h2>
            </div>
            <label className="field">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {categories.map(([value, name]) => (
                  <option key={value} value={value}>{name}</option>
                ))}
              </select>
            </label>
            <label className="field complaint-description">
              <span>Describe the issue</span>
              <textarea
                required
                minLength="5"
                maxLength="2000"
                rows="4"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Tell us where the issue is and what needs attention."
              />
            </label>
            <label className="field complaint-images">
              <span>Attach images (JPEG, PNG, or WebP; up to 5 images, 5 MB each)</span>
              <input
                key={imageInputKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(event) => setImages(Array.from(event.target.files ?? []).slice(0, 5))}
              />
            </label>
            {images.length > 0 && (
              <p className="muted-copy">{images.length} image{images.length === 1 ? '' : 's'} selected</p>
            )}
            <LoadingButton loading={createMutation.isPending} loadingText="Submitting…"
              className="button button-primary"
              disabled={createMutation.isPending || description.trim().length < 5}
              type="submit"
            >
              Submit complaint
            </LoadingButton>
          </form>
        )}

        <section className="complaint-list-section">
          <div className="complaint-list-heading">
            <div>
              <p className="eyebrow">{isAdmin ? 'Resident requests' : 'Request history'}</p>
              <h2>{isAdmin ? 'All complaints' : 'Your maintenance requests'}</h2>
            </div>
            <span className="muted-copy">{complaints.length} shown</span>
          </div>
          {complaintQuery.isLoading && <CardSkeleton label="Loading complaints…" />}
          {!complaintQuery.isLoading && complaints.length === 0 && (
            <div className="empty-state">No complaints match this status.</div>
          )}
          {complaints.length > 0 && (
            <ul className="complaint-list">
              {complaints.map((complaint) => {
                const isExpanded = expandedId === complaint.id;
                const detail = isExpanded && selectedComplaint?.id === complaint.id
                  ? selectedComplaint
                  : complaint;
                return (
                  <li className="complaint-card" key={complaint.id}>
                    <div className="complaint-card-heading">
                      <div>
                        {isAdmin && complaint.resident?.fullName && (
                          <p className="eyebrow">{complaint.resident.fullName}</p>
                        )}
                        <h3>{label(complaint.category)} · {complaint.complaintId}</h3>
                        <p className="muted-copy">
                          Submitted {new Date(complaint.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="complaint-card-status">
                        <span className={`complaint-status complaint-status-${complaint.status.toLowerCase()}`}>
                          {label(complaint.status)}
                        </span>
                        <span className={`complaint-priority complaint-priority-${complaint.priority.toLowerCase()}`}>
                          {label(complaint.priority)}
                        </span>
                      </div>
                    </div>
                    <p className="complaint-description-copy">{complaint.description}</p>
                    <button
                      className="button button-secondary complaint-details-button"
                      type="button"
                      onClick={() => {
                        setExpandedId(isExpanded ? '' : complaint.id);
                        setActionError('');
                      }}
                    >
                      {isExpanded ? 'Hide details' : 'View details and history'}
                    </button>

                    {isExpanded && (
                      <div className="complaint-details">
                        {detailQuery.isLoading && <InlineLoader dots label="Loading complaint history…" />}
                        {detailQuery.error && (
                          <p className="form-error" role="alert">{getApiErrorMessage(detailQuery.error)}</p>
                        )}
                        {detail.images?.length > 0 && (
                          <div className="complaint-images-list">
                            <h4>Attached images</h4>
                            <ul>
                              {detail.images.map((image) => (
                                <li key={image.id}>
                                  <span>{image.originalName}</span>
                                  <button
                                    className="button button-secondary"
                                    type="button"
                                    onClick={() => downloadImage(complaint.id, image)}
                                  >
                                    Download image
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="complaint-history">
                          <h4>Status and update history</h4>
                          <ol>
                            {detail.statusHistory?.map((entry, index) => (
                              <li key={`${entry.changedAt}-${index}`}>
                                <div>
                                  <strong>{label(entry.toStatus)}</strong>
                                  {entry.fromStatus && entry.fromStatus !== entry.toStatus && (
                                    <span> from {label(entry.fromStatus)}</span>
                                  )}
                                  <span> · {new Date(entry.changedAt).toLocaleString()}</span>
                                </div>
                                <p>
                                  Priority: {label(entry.priority)}
                                  {entry.assignedStaff ? ` · Assigned to ${entry.assignedStaff}` : ''}
                                </p>
                                {entry.resolutionNotes && <p>{entry.resolutionNotes}</p>}
                              </li>
                            ))}
                          </ol>
                        </div>

                        {detail.feedback && (
                          <div className="complaint-feedback">
                            <h4>Resident feedback</h4>
                            <p>{detail.feedback.comment}</p>
                          </div>
                        )}

                        {isAdmin && (
                          <form
                            className="complaint-admin-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              updateMutation.mutate({
                                complaintId: complaint.id,
                                details: adminForms[complaint.id] || {
                                  status: complaint.status,
                                  priority: complaint.priority,
                                  assignedStaff: complaint.assignedStaff || '',
                                  resolutionNotes: complaint.resolutionNotes || '',
                                },
                              });
                            }}
                          >
                            <h4>Update complaint</h4>
                            <label className="field">
                              <span>Status</span>
                              <select
                                value={adminForms[complaint.id]?.status ?? complaint.status}
                                onFocus={() => ensureAdminForm(complaint)}
                                onChange={(event) => setAdminForms((current) => ({
                                  ...current,
                                  [complaint.id]: {
                                    ...current[complaint.id],
                                    status: event.target.value,
                                  },
                                }))}
                              >
                                {statuses.map((status) => (
                                  <option key={status} value={status}>{label(status)}</option>
                                ))}
                              </select>
                            </label>
                            <label className="field">
                              <span>Priority</span>
                              <select
                                value={adminForms[complaint.id]?.priority ?? complaint.priority}
                                onFocus={() => ensureAdminForm(complaint)}
                                onChange={(event) => setAdminForms((current) => ({
                                  ...current,
                                  [complaint.id]: {
                                    ...current[complaint.id],
                                    priority: event.target.value,
                                  },
                                }))}
                              >
                                {priorities.map((priority) => (
                                  <option key={priority} value={priority}>{label(priority)}</option>
                                ))}
                              </select>
                            </label>
                            <label className="field">
                              <span>Assigned staff (optional)</span>
                              <input
                                maxLength="120"
                                value={adminForms[complaint.id]?.assignedStaff ?? complaint.assignedStaff ?? ''}
                                onFocus={() => ensureAdminForm(complaint)}
                                onChange={(event) => setAdminForms((current) => ({
                                  ...current,
                                  [complaint.id]: {
                                    ...current[complaint.id],
                                    assignedStaff: event.target.value,
                                  },
                                }))}
                              />
                            </label>
                            <label className="field complaint-admin-notes">
                              <span>Resolution / update notes</span>
                              <textarea
                                rows="3"
                                maxLength="1000"
                                value={adminForms[complaint.id]?.resolutionNotes ?? complaint.resolutionNotes ?? ''}
                                onFocus={() => ensureAdminForm(complaint)}
                                onChange={(event) => setAdminForms((current) => ({
                                  ...current,
                                  [complaint.id]: {
                                    ...current[complaint.id],
                                    resolutionNotes: event.target.value,
                                  },
                                }))}
                              />
                            </label>
                            <LoadingButton
                              className="button button-primary"
                              loading={updateMutation.isPending && updateMutation.variables?.complaintId === complaint.id}
                              loadingText="Saving…"
                              disabled={updateMutation.isPending}
                              type="submit"
                            >
                              Save update
                            </LoadingButton>
                          </form>
                        )}

                        {!isAdmin &&
                          ['RESOLVED', 'CLOSED'].includes(detail.status) &&
                          !detail.feedback && (
                            <form
                              className="complaint-feedback-form"
                              onSubmit={(event) => {
                                event.preventDefault();
                                feedbackMutation.mutate({
                                  complaintId: complaint.id,
                                  comment: feedback[complaint.id] || '',
                                });
                              }}
                            >
                              <label className="field">
                                <span>How was the resolution?</span>
                                <textarea
                                  required
                                  minLength="5"
                                  maxLength="1000"
                                  rows="3"
                                  value={feedback[complaint.id] || ''}
                                  onChange={(event) => setFeedback((current) => ({
                                    ...current,
                                    [complaint.id]: event.target.value,
                                  }))}
                                />
                              </label>
                              <LoadingButton
                                className="button button-primary"
                                loading={feedbackMutation.isPending && feedbackMutation.variables?.complaintId === complaint.id}
                                loadingText="Submitting…"
                                disabled={feedbackMutation.isPending}
                                type="submit"
                              >
                                Submit feedback
                              </LoadingButton>
                            </form>
                          )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}

export { ComplaintPage };
