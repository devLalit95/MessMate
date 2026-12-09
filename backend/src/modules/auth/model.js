import mongoose from 'mongoose';

const emergencyContactSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 30 },
    relationship: { type: String, trim: true, maxlength: 50 },
  },
  { _id: false },
);

const residentProfileSchema = new mongoose.Schema(
  {
    address: { type: String, trim: true, maxlength: 500 },
    emergencyContact: { type: emergencyContactSchema, default: undefined },
    roomNumber: { type: String, trim: true, maxlength: 30 },
    joiningDate: Date,
    leavingDate: Date,
    monthlyRent: mongoose.Schema.Types.Decimal128,
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'resident'],
      required: true,
      default: 'resident',
      immutable: true,
    },
    status: {
      type: String,
      enum: ['PENDING_APPROVAL', 'ACTIVE', 'INACTIVE'],
      required: true,
      default: 'PENDING_APPROVAL',
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    residentProfile: {
      type: residentProfileSchema,
      default: undefined,
    },
    authVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform(_document, result) {
    delete result.passwordHash;
    delete result.authVersion;
    delete result.passwordResetTokenHash;
    delete result.passwordResetExpiresAt;
    return result;
  },
});

userSchema.index({ role: 1, status: 1, createdAt: -1 });
userSchema.index({ 'residentProfile.roomNumber': 1 });

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
