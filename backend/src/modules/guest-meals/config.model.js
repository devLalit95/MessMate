import mongoose from 'mongoose';

const guestMealConfigSchema = new mongoose.Schema(
  {
    breakfastRate: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    lunchRate: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    dinnerRate: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: 0,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true },
);

guestMealConfigSchema.index({ createdAt: -1 });

const GuestMealConfig =
  mongoose.models.GuestMealConfig ||
  mongoose.model('GuestMealConfig', guestMealConfigSchema);

export default GuestMealConfig;
