import mongoose from 'mongoose';

const auditSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['PRESENT', 'ABSENT', 'CANCELLED'],
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      required: true,
    },
    correctedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    correctedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
);

const attendanceSchema = new mongoose.Schema(
  {
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    meal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meal',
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
    status: {
      type: String,
      enum: ['PRESENT', 'ABSENT', 'CANCELLED'],
      required: true,
      default: 'PRESENT',
    },
    source: {
      type: String,
      enum: ['RESIDENT', 'ADMIN'],
      required: true,
      default: 'RESIDENT',
    },
    markedAt: {
      type: Date,
      default: Date.now,
    },
    cancelledAt: Date,
    correctionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    correctedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    correctionHistory: {
      type: [auditSchema],
      default: [],
    },
  },
  { timestamps: true },
);

attendanceSchema.index(
  { resident: 1, meal: 1 },
  { unique: true, name: 'one_attendance_per_resident_meal' },
);
attendanceSchema.index({ date: 1, mealType: 1, status: 1 });

const Attendance =
  mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema);

export default Attendance;
