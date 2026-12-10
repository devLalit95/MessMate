import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'ANNOUNCEMENT',
  'MENU_CHANGE',
  'PAYMENT_DUE',
  'LEAVE_UPDATE',
  'COMPLAINT_UPDATE',
  'GUEST_MEAL_UPDATE',
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    isRead: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
    readAt: Date,
    announcement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Announcement',
    },
    referenceId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    referenceModel: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, type: 1, createdAt: -1 });

const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema);

export default Notification;
