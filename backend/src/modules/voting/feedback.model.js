import mongoose from 'mongoose';

const foodFeedbackSchema = new mongoose.Schema(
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
    dishName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

foodFeedbackSchema.index(
  { resident: 1, date: 1, mealType: 1 },
  { unique: true, name: 'one_feedback_per_resident_date_meal_type' },
);
foodFeedbackSchema.index({ date: -1, mealType: 1, rating: 1 });

const FoodFeedback =
  mongoose.models.FoodFeedback ||
  mongoose.model('FoodFeedback', foodFeedbackSchema);

export default FoodFeedback;
