import mongoose from 'mongoose';

const auditChangeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    from: { type: String, default: '' },
    to: { type: String, default: '' },
  },
  { _id: false },
);

const auditEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['UPDATED', 'RECEIPT_ADDED', 'RECEIPT_REMOVED'],
      required: true,
    },
    changes: { type: [auditChangeSchema], default: [] },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const receiptSchema = new mongoose.Schema(
  {
    storageKey: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: {
      type: String,
      enum: ['application/pdf', 'image/jpeg', 'image/png'],
      required: true,
    },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const expenseSchema = new mongoose.Schema(
  {
    expenseId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExpenseCategory',
      required: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    totalAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    expenseDate: {
      type: Date,
      required: true,
      index: true,
    },
    vendor: {
      type: String,
      trim: true,
      maxlength: 150,
    },
    receipt: { type: receiptSchema, default: undefined },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    auditHistory: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true },
);

expenseSchema.index({ expenseDate: -1, category: 1 });

const Expense = mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

export default Expense;
