import mongoose from 'mongoose';

const mealSchema = new mongoose.Schema(
  {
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
    menuItems: {
      type: [{
        type: String,
        required: true,
        trim: true,
        minlength: 1,
        maxlength: 100,
      }],
      required: true,
      validate: {
        validator: (items) => items.length >= 1 && items.length <= 30,
        message: 'A meal must contain between 1 and 30 menu items',
      },
    },
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'CANCELLED'],
      required: true,
      default: 'DRAFT',
    },
    publishedAt: Date,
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
  },
  { timestamps: true },
);

mealSchema.index({ date: 1, mealType: 1 }, { unique: true });
mealSchema.index({ date: 1, status: 1, mealType: 1 });

const Meal = mongoose.models.Meal || mongoose.model('Meal', mealSchema);

export default Meal;
