import mongoose from 'mongoose';

export const ANNOUNCEMENT_CATEGORIES = [
  'GENERAL',
  'MENU_CHANGE',
  'PAYMENT_DUE',
  'MAINTENANCE',
];

const announcementSchema = new mongoose.Schema(
  {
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
    category: {
      type: String,
      enum: ANNOUNCEMENT_CATEGORIES,
      required: true,
      default: 'GENERAL',
      index: true,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    publishedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true },
);

announcementSchema.index({ publishedAt: -1, createdAt: -1 });

const Announcement =
  mongoose.models.Announcement ||
  mongoose.model('Announcement', announcementSchema);

export default Announcement;
