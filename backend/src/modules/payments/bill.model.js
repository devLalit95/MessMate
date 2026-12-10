import mongoose from 'mongoose';

const additionalChargeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
  },
  { _id: false },
);

const billSchema = new mongoose.Schema(
  {
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    periodMonth: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    roomRent: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    messCharges: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    guestMealCharges: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    additionalCharges: {
      type: [additionalChargeSchema],
      default: [],
    },
    discount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    totalPayable: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    amountPaid: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    outstandingBalance: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'],
      required: true,
      default: 'UNPAID',
      index: true,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true },
);

billSchema.index({ resident: 1, periodMonth: 1 }, { unique: true });
billSchema.index({ dueDate: 1, outstandingBalance: 1 });

const Bill = mongoose.models.Bill || mongoose.model('Bill', billSchema);

export default Bill;
