import { CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  listAdminNotifications,
  listAnnouncements,
  listOwnNotifications,
  listResidents,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  notifyPaymentDues,
  publishAnnouncement,
} from '../auth/api.js';
import { useAuthStore } from '../auth/authStore.js';
import { getApiErrorMessage } from '../auth/errors.js';
import './notifications.css';

function formatLabel(value) {
  return value.replaceAll('_', ' ');
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString() : '';
}

export function NotificationsPage({ announcementsOnly = false }) {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [announcementForm, setAnnouncementForm] = useState({
    category: 'GENERAL',
    title: '',
    message: '',
  });
  const [dueForm, setDueForm] = useState({
    residentId: '',
    periodMonth: '',
    message: '',
  });

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [announcementCategory, setAnnouncementCategory] = useState('');

  const residentsQuery = useQuery({
    queryKey: ['notifications', 'residents'],
    queryFn: () => listResidents({ limit: 100, status: 'ACTIVE', sortBy: 'fullName', sortOrder: 'asc' }),
    enabled: isAdmin,
  });

  const notificationsQuery = useQuery({
    queryKey: [
      'notifications',
      isAdmin ? 'admin' : 'own',
      unreadOnly,
      typeFilter,
    ],
    enabled: !announcementsOnly,
    queryFn: () => {
      const params = {
        unreadOnly: !isAdmin && unreadOnly ? 'true' : undefined,
        type: typeFilter || undefined,
        limit: 100,
      };
      return isAdmin
        ? listAdminNotifications(params)
        : listOwnNotifications(params);
    },
  });

  const announcementsQuery = useQuery({
    queryKey: ['notifications', 'announcements', announcementCategory],
    queryFn: () =>
      listAnnouncements({
        category: announcementCategory || undefined,
        limit: 50,
      }),
  });

  const refreshNotifications = async () => {
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const publishMutation = useMutation({
    mutationFn: publishAnnouncement,
    onSuccess: async (data) => {
      setAnnouncementForm({ category: 'GENERAL', title: '', message: '' });
      setActionError('');
      setActionSuccess(
        `Announcement published (${data.notifiedCount} active residents notified).`,
      );
      await refreshNotifications();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const duesMutation = useMutation({
    mutationFn: notifyPaymentDues,
    onSuccess: async (data) => {
      setDueForm({ residentId: '', periodMonth: '', message: '' });
      setActionError('');
      setActionSuccess(
        `Payment due reminders sent to ${data.notifiedCount} resident(s).`,
      );
      await refreshNotifications();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: async () => {
      setActionError('');
      await refreshNotifications();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: async () => {
      setActionError('');
      setActionSuccess('All notifications marked as read.');
      await refreshNotifications();
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  });

  const residents = residentsQuery.data?.data.residents ?? [];
  const notifications = notificationsQuery.data?.data.notifications ?? [];
  const unreadCount = notificationsQuery.data?.data.unreadCount ?? 0;
  const announcements = announcementsQuery.data?.data.announcements ?? [];

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <Link className="button button-secondary" to="/app">Dashboard</Link>
      </header>

      <section className="content-panel notifications-page">
        <div className="notifications-heading">
          <p className="eyebrow">{isAdmin ? 'Administration' : 'My account'}</p>
          <h1>{announcementsOnly ? 'Announcements' : isAdmin ? 'Notifications and announcements' : 'Notifications'}</h1>
          <p className="muted-copy">
            {isAdmin
              ? 'Publish announcements, broadcast menu updates, and send payment due reminders.'
              : 'Stay updated on menu changes, payment dues, leave approvals, complaint updates, and announcements.'}
          </p>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {actionSuccess && <p className="notifications-success" role="status">{actionSuccess}</p>}

        {isAdmin && (
          <>
            <form
              className="notifications-panel"
              onSubmit={(event) => {
                event.preventDefault();
                publishMutation.mutate(announcementForm);
              }}
            >
              <div>
                <p className="eyebrow">Broadcast</p>
                <h2>Publish announcement</h2>
              </div>
              <div className="notifications-grid">
                <label className="field">
                  <span>Category</span>
                  <select
                    value={announcementForm.category}
                    onChange={(event) =>
                      setAnnouncementForm((current) => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                  >
                    <option value="GENERAL">General announcement</option>
                    <option value="MENU_CHANGE">Menu change</option>
                    <option value="PAYMENT_DUE">Payment due</option>
                    <option value="MAINTENANCE">Maintenance</option>
                  </select>
                </label>
                <label className="field">
                  <span>Title</span>
                  <input
                    type="text"
                    minLength="3"
                    maxLength="150"
                    value={announcementForm.title}
                    onChange={(event) =>
                      setAnnouncementForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    placeholder="Sunday Special Dinner Timing"
                    required
                  />
                </label>
                <label className="field notifications-full-field">
                  <span>Message</span>
                  <textarea
                    rows="3"
                    minLength="5"
                    maxLength="2000"
                    value={announcementForm.message}
                    onChange={(event) =>
                      setAnnouncementForm((current) => ({
                        ...current,
                        message: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>
              <LoadingButton loading={publishMutation.isPending} loadingText="Publishing…"
                className="button button-primary"
                disabled={publishMutation.isPending}
                type="submit"
              >
                Publish announcement
              </LoadingButton>
            </form>

            <form
              className="notifications-panel"
              onSubmit={(event) => {
                event.preventDefault();
                duesMutation.mutate({
                  residentId: dueForm.residentId || undefined,
                  periodMonth: dueForm.periodMonth || undefined,
                  message: dueForm.message.trim() || undefined,
                });
              }}
            >
              <div>
                <p className="eyebrow">Billing reminders</p>
                <h2>Notify residents about payment dues</h2>
              </div>
              <div className="notifications-grid">
                <label className="field">
                  <span>Resident (optional, leave empty for all due)</span>
                  <select
                    value={dueForm.residentId}
                    onChange={(event) =>
                      setDueForm((current) => ({
                        ...current,
                        residentId: event.target.value,
                      }))
                    }
                  >
                    <option value="">All active residents with dues</option>
                    {residents.map((resident) => (
                      <option key={resident.id} value={resident.id}>
                        {resident.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Billing period (optional)</span>
                  <input
                    type="month"
                    value={dueForm.periodMonth}
                    onChange={(event) =>
                      setDueForm((current) => ({
                        ...current,
                        periodMonth: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="field notifications-full-field">
                  <span>Custom message (optional)</span>
                  <textarea
                    rows="2"
                    maxLength="1000"
                    value={dueForm.message}
                    onChange={(event) =>
                      setDueForm((current) => ({
                        ...current,
                        message: event.target.value,
                      }))
                    }
                    placeholder="Leave blank to send automatic outstanding balance details"
                  />
                </label>
              </div>
              <LoadingButton loading={duesMutation.isPending} loadingText="Sending…"
                className="button button-primary"
                disabled={duesMutation.isPending}
                type="submit"
              >
                Send due reminders
              </LoadingButton>
            </form>
          </>
        )}

        {!announcementsOnly && <div className="notifications-panel">
          <div className="notifications-panel-header">
            <div>
              <p className="eyebrow">In-app inbox</p>
              <h2>
                {isAdmin
                  ? 'Recent notifications'
                  : `My notifications (${unreadCount} unread)`}
              </h2>
            </div>
            {!isAdmin && unreadCount > 0 && (
              <LoadingButton loading={markAllReadMutation.isPending} loadingText="Updating…"
                className="button button-secondary"
                disabled={markAllReadMutation.isPending}
                onClick={() => markAllReadMutation.mutate()}
                type="button"
              >
                Mark all as read
              </LoadingButton>
            )}
          </div>

          <div className="notifications-filters">
            {!isAdmin && (
              <label className="field">
                <span>View</span>
                <select
                  value={unreadOnly ? 'unread' : 'all'}
                  onChange={(event) => setUnreadOnly(event.target.value === 'unread')}
                >
                  <option value="all">All notifications</option>
                  <option value="unread">Unread only</option>
                </select>
              </label>
            )}
            <label className="field">
              <span>Type</span>
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                <option value="">All types</option>
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="MENU_CHANGE">Menu change</option>
                <option value="PAYMENT_DUE">Payment due</option>
                <option value="LEAVE_UPDATE">Leave update</option>
                <option value="COMPLAINT_UPDATE">Complaint update</option>
              </select>
            </label>
          </div>

          {notificationsQuery.isLoading && <CardSkeleton label="Loading notifications…" />}
          {notificationsQuery.error && <p className="form-error" role="alert">{getApiErrorMessage(notificationsQuery.error)}</p>}
          {!notificationsQuery.isLoading && !notificationsQuery.error && notifications.length === 0 && (
            <div className="empty-state">No notifications match these filters.</div>
          )}
          {notifications.length > 0 && (
            <ul className="notifications-list">
              {notifications.map((item) => (
                <li
                  className={`notification-card ${!item.isRead && !isAdmin ? 'notification-card-unread' : ''}`}
                  key={item.id}
                >
                  <div>
                    <div className="notification-card-header">
                      <div>
                        <p className="eyebrow">
                          {formatLabel(item.type)}
                          {isAdmin && item.recipientName ? ` · ${item.recipientName}` : ''}
                        </p>
                        <h3>{item.title}</h3>
                      </div>
                      <span className={`status-badge ${item.isRead ? 'status-cancelled' : 'status-published'}`}>
                        {item.isRead ? 'READ' : 'UNREAD'}
                      </span>
                    </div>
                    <p className="notification-message">{item.message}</p>
                    <p className="notification-meta">{formatDateTime(item.createdAt)}</p>
                  </div>
                  {!isAdmin && !item.isRead && (
                    <LoadingButton
                      className="button button-secondary"
                      loading={markReadMutation.isPending && markReadMutation.variables === item.id}
                      loadingText="Updating…"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(item.id)}
                      type="button"
                    >
                      Mark as read
                    </LoadingButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>}

        <div className="notifications-panel">
          <div className="notifications-panel-header">
            <div>
              <p className="eyebrow">Notice board</p>
              <h2>Previous announcements</h2>
            </div>
            <label className="field">
              <span>Category</span>
              <select
                value={announcementCategory}
                onChange={(event) => setAnnouncementCategory(event.target.value)}
              >
                <option value="">All categories</option>
                <option value="GENERAL">General</option>
                <option value="MENU_CHANGE">Menu change</option>
                <option value="PAYMENT_DUE">Payment due</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </label>
          </div>

          {announcementsQuery.isLoading && <CardSkeleton label="Loading announcements…" />}
          {announcementsQuery.error && <p className="form-error" role="alert">{getApiErrorMessage(announcementsQuery.error)}</p>}
          {!announcementsQuery.isLoading && !announcementsQuery.error && announcements.length === 0 && (
            <div className="empty-state">No announcements have been published yet.</div>
          )}
          {announcements.length > 0 && (
            <ul className="notifications-list">
              {announcements.map((item) => (
                <li className="notification-card" key={item.id}>
                  <div>
                    <p className="eyebrow">{formatLabel(item.category)}</p>
                    <h3>{item.title}</h3>
                    <p className="notification-message">{item.message}</p>
                    <p className="notification-meta">
                      {item.publishedByName ? `${item.publishedByName} · ` : ''}
                      {formatDateTime(item.publishedAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
