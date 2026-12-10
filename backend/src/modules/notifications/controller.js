import asyncHandler from '../../utils/asyncHandler.js';
import * as notificationService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const publishAnnouncement = asyncHandler(async (req, res) => {
  const result = await notificationService.publishAnnouncement(
    req.body,
    req.user.id,
  );
  return success(
    res,
    'Announcement published successfully',
    result,
    null,
    201,
  );
});

export const listAnnouncements = asyncHandler(async (req, res) => {
  const result = await notificationService.listAnnouncements(
    req.validatedQuery,
  );
  return success(
    res,
    'Announcements retrieved successfully',
    { announcements: result.announcements },
    result.meta,
  );
});

export const notifyPaymentDues = asyncHandler(async (req, res) => {
  const result = await notificationService.notifyPaymentDues(
    req.body,
    req.user.id,
  );
  return success(
    res,
    'Payment due notifications sent',
    result,
    null,
    201,
  );
});

export const listOwnNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listOwnNotifications(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Notifications retrieved successfully',
    {
      notifications: result.notifications,
      unreadCount: result.unreadCount,
    },
    result.meta,
  );
});

export const listAdminNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listAdminNotifications(
    req.validatedQuery,
  );
  return success(
    res,
    'Notifications retrieved successfully',
    { notifications: result.notifications },
    result.meta,
  );
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationAsRead(
    req.params.notificationId,
    req.user.id,
  );
  return success(res, 'Notification marked as read', { notification });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsAsRead(
    req.user.id,
  );
  return success(res, 'All notifications marked as read', result);
});
