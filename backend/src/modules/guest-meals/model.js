import mongoose from 'mongoose';

const guestMealSchema = new mongoose.Schema(
  {
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner'],
      required: true,
    },
    guestCount: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      required: true,
      default: 'PENDING',
      index: true,
    },
    unitRate: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    totalCharge: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: Date,
    cancelledAt: Date,
  },
  { timestamps: true },
);

guestMealSchema.index(
  { resident: 1, date: 1, mealType: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['PENDING', 'APPROVED'] } },
    name: 'one_active_guest_meal_per_resident_date_type',
  },
);
guestMealSchema.index({ date: 1, mealType: 1, status: 1 });
guestMealSchema.index({ resident: 1, status: 1, date: 1 });

const GuestMeal =
  mongoose.models.GuestMeal || mongoose.model('GuestMeal', guestMealSchema);

export default GuestMeal;
