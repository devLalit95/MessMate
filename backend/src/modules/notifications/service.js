import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import User from '../auth/model.js';
import Bill from '../payments/bill.model.js';
import Announcement from './announcement.model.js';
import Notification from './model.js';

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${label} not found`, 404);
  }
}

function formatAnnouncement(announcement) {
  const publisher =
    announcement.publishedBy && typeof announcement.publishedBy === 'object'
      ? announcement.publishedBy
      : null;
  return {
    id: announcement.id,
    title: announcement.title,
    message: announcement.message,
    category: announcement.category,
    publishedBy:
      publisher?._id?.toString() || announcement.publishedBy?.toString(),
    publishedByName: publisher?.fullName,
    publishedAt: announcement.publishedAt,
    createdAt: announcement.createdAt,
  };
}

function formatNotification(notification) {
  const recipient =
    notification.recipient && typeof notification.recipient === 'object'
      ? notification.recipient
      : null;
  return {
    id: notification.id,
    recipientId:
      recipient?._id?.toString() || notification.recipient?.toString(),
    recipientName: recipient?.fullName,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    isRead: notification.isRead,
    readAt: notification.readAt,
    announcementId: notification.announcement?.toString() || null,
    referenceId: notification.referenceId || null,
    referenceModel: notification.referenceModel || null,
    createdAt: notification.createdAt,
  };
}

export async function notifyResident({
  recipientId,
  type,
  title,
  message,
  referenceId,
  referenceModel,
  createdBy,
  announcementId,
}) {
  if (!recipientId) {
    return null;
  }
  const notification = await Notification.create({
    recipient: recipientId,
    type,
    title,
    message,
    referenceId,
    referenceModel,
    createdBy,
    announcement: announcementId,
  });
  return formatNotification(notification);
}

export async function notifyActiveResidents({
  type,
  title,
  message,
  referenceId,
  referenceModel,
  createdBy,
  announcementId,
}) {
  const activeResidents = await User.find({
    role: 'resident',
    status: 'ACTIVE',
  }).select('_id');

  if (activeResidents.length === 0) {
    return [];
  }

  const docs = activeResidents.map((resident) => ({
    recipient: resident._id,
    type,
    title,
    message,
    referenceId,
    referenceModel,
    createdBy,
    announcement: announcementId,
  }));
  const inserted = await Notification.insertMany(docs);
  return inserted.map(formatNotification);
}

export async function publishAnnouncement(input, adminId) {
  const announcement = await Announcement.create({
    title: input.title,
    message: input.message,
    category: input.category || 'GENERAL',
    publishedBy: adminId,
    publishedAt: new Date(),
  });

  const type =
    announcement.category === 'MENU_CHANGE' ? 'MENU_CHANGE' : 'ANNOUNCEMENT';
  const notifications = await notifyActiveResidents({
    type,
    title: announcement.title,
    message: announcement.message,
    announcementId: announcement._id,
    referenceId: announcement.id,
    referenceModel: 'Announcement',
    createdBy: adminId,
  });

  await announcement.populate('publishedBy', 'fullName');
  return {
    announcement: formatAnnouncement(announcement),
    notifiedCount: notifications.length,
  };
}

export async function listAnnouncements(filters) {
  const query = {};
  if (filters.category) {
    query.category = filters.category;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Announcement.find(query)
      .populate('publishedBy', 'fullName')
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Announcement.countDocuments(query),
  ]);

  return {
    announcements: records.map(formatAnnouncement),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function notifyPaymentDues(input, adminId) {
  const query = {
    outstandingBalance: { $gt: 0 },
    status: { $in: ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'] },
  };

  if (input.residentId) {
    validId(input.residentId, 'Resident');
    const resident = await User.findOne({
      _id: input.residentId,
      role: 'resident',
    });
    if (!resident) {
      throw new AppError('Resident not found', 404);
    }
    query.resident = resident._id;
  }

  if (input.periodMonth) {
    query.periodMonth = input.periodMonth;
  }

  const bills = await Bill.find(query)
    .populate('resident', 'fullName status')
    .sort({ dueDate: 1 });

  const dueByResident = new Map();
  for (const bill of bills) {
    if (!bill.resident || bill.resident.status !== 'ACTIVE') {
      continue;
    }
    const residentId = bill.resident._id.toString();
    const balance = new Decimal(bill.outstandingBalance.toString());
    if (!dueByResident.has(residentId)) {
      dueByResident.set(residentId, {
        residentId,
        totalDue: new Decimal(0),
        periods: [],
        earliestDueDate: bill.dueDate.toISOString().slice(0, 10),
      });
    }
    const entry = dueByResident.get(residentId);
    entry.totalDue = entry.totalDue.plus(balance);
    entry.periods.push(bill.periodMonth);
  }

  if (dueByResident.size === 0) {
    return { notifiedCount: 0, notifications: [] };
  }

  const docs = Array.from(dueByResident.values()).map((entry) => ({
    recipient: entry.residentId,
    type: 'PAYMENT_DUE',
    title: `Payment due reminder (₹${entry.totalDue.toFixed(2)})`,
    message:
      input.message ||
      `You have an outstanding balance of ₹${entry.totalDue.toFixed(2)} for ${entry.periods.join(', ')} (due ${entry.earliestDueDate}).`,
    referenceId: entry.periods[0],
    referenceModel: 'Bill',
    createdBy: adminId,
  }));

  const inserted = await Notification.insertMany(docs);
  return {
    notifiedCount: inserted.length,
    notifications: inserted.map(formatNotification),
  };
}

export async function listOwnNotifications(residentId, filters) {
  const query = { recipient: residentId };
  if (filters.unreadOnly) {
    query.isRead = false;
  }
  if (filters.type) {
    query.type = filters.type;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total, unreadCount] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Notification.countDocuments(query),
    Notification.countDocuments({ recipient: residentId, isRead: false }),
  ]);

  return {
    notifications: records.map(formatNotification),
    unreadCount,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function listAdminNotifications(filters) {
  const query = {};
  if (filters.type) {
    query.type = filters.type;
  }
  if (filters.unreadOnly) {
    query.isRead = false;
  }
  if (filters.recipientId) {
    validId(filters.recipientId, 'Resident');
    query.recipient = filters.recipientId;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Notification.find(query)
      .populate('recipient', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Notification.countDocuments(query),
  ]);

  return {
    notifications: records.map(formatNotification),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function markNotificationAsRead(notificationId, residentId) {
  validId(notificationId, 'Notification');
  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: residentId,
  });
  if (!notification) {
    throw new AppError('Notification not found', 404);
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }
  return formatNotification(notification);
}

export async function markAllNotificationsAsRead(residentId) {
  const now = new Date();
  const result = await Notification.updateMany(
    { recipient: residentId, isRead: false },
    { $set: { isRead: true, readAt: now } },
  );
  return { modifiedCount: result.modifiedCount };
}
