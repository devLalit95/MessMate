import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema(
  {
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: true,
      index: true,
    },
    bill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      required: true,
      index: true,
    },
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    allocationType: {
      type: String,
      enum: ['OLDEST_DUE_FIRST', 'MANUAL'],
      required: true,
    },
  },
  { timestamps: true },
);

allocationSchema.index({ payment: 1, bill: 1 }, { unique: true });

const PaymentAllocation =
  mongoose.models.PaymentAllocation ||
  mongoose.model('PaymentAllocation', allocationSchema);

export default PaymentAllocation;
