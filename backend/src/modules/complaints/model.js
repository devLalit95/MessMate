import mongoose from 'mongoose';

export const COMPLAINT_CATEGORIES = [
  'ELECTRICAL',
  'PLUMBING',
  'CLEANING',
  'FURNITURE',
  'INTERNET',
  'WATER_SUPPLY',
  'OTHER',
];

export const COMPLAINT_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];

export const COMPLAINT_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const imageSchema = new mongoose.Schema(
  {
    imageId: { type: String, required: true },
    storageKey: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: {
      type: String,
      enum: ['image/jpeg', 'image/png', 'image/webp'],
      required: true,
    },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: [...COMPLAINT_STATUSES, null], default: null },
    toStatus: { type: String, enum: COMPLAINT_STATUSES, required: true },
    priority: { type: String, enum: COMPLAINT_PRIORITIES, required: true },
    assignedStaff: { type: String, maxlength: 120 },
    resolutionNotes: { type: String, maxlength: 1000 },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const feedbackSchema = new mongoose.Schema(
  {
    comment: { type: String, required: true, maxlength: 1000 },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      required: true,
      default: 'SUBMITTED',
      index: true,
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      required: true,
      default: 'MEDIUM',
      index: true,
    },
    assignedStaff: { type: String, trim: true, maxlength: 120 },
    resolutionNotes: { type: String, trim: true, maxlength: 1000 },
    images: { type: [imageSchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
    feedback: { type: feedbackSchema, default: undefined },
    statusChangedAt: { type: Date, required: true, default: Date.now },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true },
);

complaintSchema.index({ resident: 1, createdAt: -1 });
complaintSchema.index({ status: 1, priority: 1, createdAt: -1 });

const Complaint =
  mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);

export default Complaint;
