import mongoose from 'mongoose';

const pollVoteSchema = new mongoose.Schema(
  {
    poll: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodPoll',
      required: true,
      index: true,
    },
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    optionId: {
      type: String,
      required: true,
    },
    votedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    changedAt: Date,
  },
  { timestamps: true },
);

pollVoteSchema.index(
  { poll: 1, resident: 1 },
  { unique: true, name: 'one_vote_per_resident_per_poll' },
);
pollVoteSchema.index({ poll: 1, optionId: 1 });

const PollVote =
  mongoose.models.PollVote || mongoose.model('PollVote', pollVoteSchema);

export default PollVote;
