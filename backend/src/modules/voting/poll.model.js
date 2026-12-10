import mongoose from 'mongoose';

const pollOptionSchema = new mongoose.Schema(
  {
    optionId: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
  },
  { _id: false },
);

const foodPollSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner'],
    },
    options: {
      type: [pollOptionSchema],
      required: true,
      validate: {
        validator: (items) => items.length >= 2 && items.length <= 15,
        message: 'A poll must contain between 2 and 15 dish options',
      },
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    endDate: {
      type: Date,
      required: true,
      index: true,
    },
    allowVoteChange: {
      type: Boolean,
      required: true,
      default: false,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'CLOSED'],
      required: true,
      default: 'ACTIVE',
      index: true,
    },
    resultsPublished: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
    resultsPublishedAt: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true },
);

foodPollSchema.index({ status: 1, startDate: 1, endDate: 1 });

const FoodPoll =
  mongoose.models.FoodPoll || mongoose.model('FoodPoll', foodPollSchema);

export default FoodPoll;
