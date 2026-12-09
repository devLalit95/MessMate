import mongoose from 'mongoose';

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

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
