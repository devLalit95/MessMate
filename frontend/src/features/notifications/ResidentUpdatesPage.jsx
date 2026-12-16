import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Bell, Check, CheckCheck, Megaphone } from 'lucide-react'
import {
  listAnnouncements,
  listOwnNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { AlertBanner, CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Button, SegmentedControl, Select, TabPanel, Tabs, Tag } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-updates.css'

const TYPE_LABELS = {
  ANNOUNCEMENT: 'Announcement',
  MENU_CHANGE: 'Menu change',
  PAYMENT_DUE: 'Payment due',
  LEAVE_UPDATE: 'Leave update',
  COMPLAINT_UPDATE: 'Complaint update',
}

const CATEGORY_TONES = {
  GENERAL: 'neutral',
  MENU_CHANGE: 'success',
  PAYMENT_DUE: 'warning',
  MAINTENANCE: 'info',
}

function formatDateTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export function ResidentUpdatesPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'announcements' ? 'announcements' : 'notifications'

  const [viewMode, setViewMode] = useState('all') // 'all' | 'unread'
  const [typeFilter, setTypeFilter] = useState('')
  const [announcementCategory, setAnnouncementCategory] = useState('')
  const [markingId, setMarkingId] = useState(null)

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'own', viewMode === 'unread', typeFilter],
    queryFn: () =>
      listOwnNotifications({
        unreadOnly: viewMode === 'unread' ? 'true' : undefined,
        type: typeFilter || undefined,
        limit: 100,
      }),
  })

  const announcementsQuery = useQuery({
    queryKey: ['notifications', 'announcements', announcementCategory],
    queryFn: () =>
      listAnnouncements({
        category: announcementCategory || undefined,
        limit: 50,
      }),
    enabled: activeTab === 'announcements',
  })

  const markReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onMutate: (id) => setMarkingId(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
    onSettled: () => setMarkingId(null),
  })

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
      toast.success('All notifications marked as read')
    },
  })

  const selectTab = (next) => {
    if (next === activeTab) return
    setSearchParams((curr) => {
      const params = new URLSearchParams(curr)
      if (next === 'announcements') params.set('tab', 'announcements')
      else params.delete('tab')
      return params
    }, { preventScrollReset: true })
  }

  const notifications = notificationsQuery.data?.data?.notifications ?? []
  const unreadCount = notificationsQuery.data?.data?.unreadCount ?? 0
  const announcements = announcementsQuery.data?.data?.announcements ?? []
  const hasNotificationFilters = viewMode === 'unread' || Boolean(typeFilter)

  return (
    <PageContainer>
      <PageHeader
        title="Updates"
        description="Personal account notifications and official mess announcements."
        actions={
          activeTab === 'notifications' &&
          unreadCount > 0 && (
            <LoadingButton
              className="mm-btn mm-btn-outline mm-btn-sm"
              loading={markAllMutation.isPending}
              loadingText="Marking…"
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck size={15} aria-hidden="true" />
              <span>Mark all as read</span>
            </LoadingButton>
          )
        }
      />

      <Tabs
        tabs={[
          { value: 'notifications', label: 'Notifications', count: unreadCount > 0 ? unreadCount : undefined },
          { value: 'announcements', label: 'Announcements' },
        ]}
        value={activeTab}
        onChange={selectTab}
        idPrefix="resident-updates"
        label="Updates sections"
      />

      <TabPanel value="notifications" active={activeTab}>
        <div className="resident-updates-stack">
          <div className="resident-updates-toolbar">
            <SegmentedControl
              label="Filter notifications by read state"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: unreadCount > 0 ? `Unread (${unreadCount})` : 'Unread' },
              ]}
            />

            <div className="resident-updates-type-filter">
              <Select
                aria-label="Filter notifications by type"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                <option value="">All types</option>
                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {(markReadMutation.error || markAllMutation.error) && (
            <AlertBanner tone="danger" title="Could not update notification status">
              {getApiErrorMessage(markReadMutation.error || markAllMutation.error)}
            </AlertBanner>
          )}

          {notificationsQuery.isLoading && (
            <div className="resident-updates-feed">
              <CardSkeleton lines={3} label="Loading notifications…" />
              <CardSkeleton lines={3} />
            </div>
          )}

          {notificationsQuery.error && (
            <EmptyState
              variant="error"
              title="Could not load notifications"
              description={getApiErrorMessage(notificationsQuery.error)}
              action={<Button variant="outline" size="sm" onClick={() => notificationsQuery.refetch()}>Retry</Button>}
            />
          )}

          {!notificationsQuery.isLoading && !notificationsQuery.error && notifications.length === 0 && (
            <EmptyState
              icon={Bell}
              variant={hasNotificationFilters ? 'filtered' : 'empty'}
              title={hasNotificationFilters ? 'No matching notifications' : 'No notifications yet'}
              description={
                hasNotificationFilters
                  ? 'Clear your filters to see all notifications.'
                  : 'Updates on your bills, leave requests, meals, and complaints will appear here.'
              }
              action={
                hasNotificationFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setViewMode('all')
                      setTypeFilter('')
                    }}
                  >
                    Show all notifications
                  </Button>
                )
              }
            />
          )}

          {!notificationsQuery.isLoading && !notificationsQuery.error && notifications.length > 0 && (
            <ul className="mm-card resident-notification-list">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className="resident-notification-row"
                  data-unread={!item.isRead ? 'true' : 'false'}
                >
                  <span className="resident-update-dot" data-read={item.isRead} aria-hidden="true" />
                  <div className="resident-notification-body">
                    <div className="resident-notification-meta">
                      <Tag tone={CATEGORY_TONES[item.type] || 'neutral'}>
                        {TYPE_LABELS[item.type] || item.type}
                      </Tag>
                      <StatusBadge
                        status={item.isRead ? 'read' : 'unread'}
                        label={item.isRead ? 'Read' : 'Unread'}
                      />
                      {item.createdAt && (
                        <time className="mm-hint mm-num" dateTime={item.createdAt}>
                          {formatDateTime(item.createdAt)}
                        </time>
                      )}
                    </div>
                    <h3 className="resident-notification-title">{item.title}</h3>
                    <p className="resident-notification-msg">{item.message}</p>
                  </div>

                  {!item.isRead && (
                    <div className="resident-notification-action">
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={markReadMutation.isPending && markingId === item.id}
                        onClick={() => markReadMutation.mutate(item.id)}
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>Mark read</span>
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </TabPanel>

      <TabPanel value="announcements" active={activeTab}>
        <div className="resident-updates-stack">
          <div className="resident-updates-toolbar">
            <div className="resident-updates-type-filter">
              <Select
                aria-label="Filter announcements by category"
                value={announcementCategory}
                onChange={(event) => setAnnouncementCategory(event.target.value)}
              >
                <option value="">All categories</option>
                <option value="GENERAL">General</option>
                <option value="MENU_CHANGE">Menu change</option>
                <option value="PAYMENT_DUE">Payment due</option>
                <option value="MAINTENANCE">Maintenance</option>
              </Select>
            </div>
          </div>

          {announcementsQuery.isLoading && (
            <div className="resident-updates-feed">
              <CardSkeleton lines={3} label="Loading announcements…" />
              <CardSkeleton lines={3} />
            </div>
          )}

          {announcementsQuery.error && (
            <EmptyState
              variant="error"
              title="Could not load announcements"
              description={getApiErrorMessage(announcementsQuery.error)}
              action={<Button variant="outline" size="sm" onClick={() => announcementsQuery.refetch()}>Retry</Button>}
            />
          )}

          {!announcementsQuery.isLoading && !announcementsQuery.error && announcements.length === 0 && (
            <EmptyState
              icon={Megaphone}
              variant={announcementCategory ? 'filtered' : 'empty'}
              title={announcementCategory ? 'No matching announcements' : 'No announcements published'}
              description={
                announcementCategory
                  ? 'Try another category to view earlier notices.'
                  : 'Property-wide notices posted by the administrator will appear here.'
              }
              action={
                announcementCategory && (
                  <Button variant="outline" size="sm" onClick={() => setAnnouncementCategory('')}>
                    All categories
                  </Button>
                )
              }
            />
          )}

          {!announcementsQuery.isLoading && !announcementsQuery.error && announcements.length > 0 && (
            <ul className="resident-announcement-list">
              {announcements.map((item) => (
                <li key={item.id} className="mm-card resident-announcement-card">
                  <div className="resident-announcement-head">
                    <Tag tone={CATEGORY_TONES[item.category] || 'neutral'}>
                      {TYPE_LABELS[item.category] || item.category.replaceAll('_', ' ')}
                    </Tag>
                    <span className="mm-hint mm-num">
                      {[item.publishedByName, formatDateTime(item.publishedAt)].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <h3 className="resident-announcement-title">{item.title}</h3>
                  <p className="resident-announcement-msg">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </TabPanel>
    </PageContainer>
  )
}
