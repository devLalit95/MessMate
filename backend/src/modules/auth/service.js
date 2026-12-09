import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import env from '../../config/env.js';
import RefreshSession from './refreshSession.model.js';
import User from './model.js';

const PASSWORD_HASH_ROUNDS = 12;

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function requireSecret(secret, name) {
  if (!secret || secret.length < 32) {
    throw new Error(`${name} must be configured with at least 32 characters`);
  }
  return secret;
}

function durationInMilliseconds(duration) {
  const match = /^([1-9]\d*)(ms|s|m|h|d)$/.exec(duration);
  if (!match) {
    throw new Error('PASSWORD_RESET_TOKEN_EXPIRY has an invalid duration');
  }
  const multipliers = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return Number(match[1]) * multipliers[match[2]];
}

function tokenExpiry(token) {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === 'string' || typeof decoded.exp !== 'number') {
    throw new Error('Generated token is missing an expiry');
  }
  return new Date(decoded.exp * 1000);
}

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
  };
}

async function createSession(user) {
  const sessionId = new mongoose.Types.ObjectId();
  const authVersion = user.authVersion || 0;
  const refreshToken = jwt.sign(
    { sub: user.id, sid: sessionId.toString(), ver: authVersion },
    requireSecret(env.jwtRefreshSecret, 'JWT_REFRESH_SECRET'),
    { expiresIn: env.refreshTokenExpiry },
  );
  const accessToken = jwt.sign(
    { sub: user.id, sid: sessionId.toString(), ver: authVersion },
    requireSecret(env.jwtAccessSecret, 'JWT_ACCESS_SECRET'),
    { expiresIn: env.accessTokenExpiry },
  );

  await RefreshSession.create({
    _id: sessionId,
    user: user._id,
    tokenHash: tokenHash(refreshToken),
    expiresAt: tokenExpiry(refreshToken),
  });

  return { accessToken, refreshToken };
}

function verifyRefreshToken(token) {
  try {
    const claims = jwt.verify(
      token,
      requireSecret(env.jwtRefreshSecret, 'JWT_REFRESH_SECRET'),
    );
    if (
      typeof claims !== 'object' ||
      typeof claims.sub !== 'string' ||
      typeof claims.sid !== 'string' ||
      typeof claims.ver !== 'number'
    ) {
      throw new AppError('Invalid refresh token', 401);
    }
    return claims;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Invalid refresh token', 401);
  }
}

export async function registerResident(input) {
  const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);
  try {
    const user = await User.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: 'resident',
      status: 'PENDING_APPROVAL',
    });
    return publicUser(user);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An account with this email already exists', 409);
    }
    throw error;
  }
}

export async function login(email, password) {
  const user = await User.findOne({ email }).select('+passwordHash +authVersion');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (user.status === 'PENDING_APPROVAL') {
    throw new AppError('Registration is awaiting admin approval', 403);
  }
  if (user.status !== 'ACTIVE') {
    throw new AppError('Account is inactive', 403);
  }

  return { user: publicUser(user), tokens: await createSession(user) };
}

export async function refreshSession(token) {
  if (!token) {
    throw new AppError('Refresh token is required', 401);
  }
  const claims = verifyRefreshToken(token);
  const session = await RefreshSession.findOneAndDelete({
    _id: claims.sid,
    user: claims.sub,
    tokenHash: tokenHash(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) {
    throw new AppError('Invalid refresh token', 401);
  }

  const user = await User.findById(claims.sub).select('+authVersion');
  if (
    !user ||
    user.status !== 'ACTIVE' ||
    user.authVersion !== claims.ver
  ) {
    throw new AppError('Invalid refresh token', 401);
  }

  return { user: publicUser(user), tokens: await createSession(user) };
}

export async function logout(token) {
  if (!token) {
    return;
  }

  let claims;
  try {
    claims = verifyRefreshToken(token);
  } catch {
    return;
  }

  await RefreshSession.deleteOne({
    _id: claims.sid,
    user: claims.sub,
    tokenHash: tokenHash(token),
  });
}

export async function getPendingRegistrations() {
  const users = await User.find({
    role: 'resident',
    status: 'PENDING_APPROVAL',
  })
    .sort({ createdAt: 1 })
    .select('fullName email phone status createdAt');
  return users.map(publicUser);
}

export async function approveRegistration(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError('Registration not found', 404);
  }
  const user = await User.findOneAndUpdate(
    { _id: userId, role: 'resident', status: 'PENDING_APPROVAL' },
    { $set: { status: 'ACTIVE' } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new AppError('Pending registration not found', 404);
  }
  return publicUser(user);
}

export async function setResidentStatus(userId, status) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError('Resident not found', 404);
  }
  const user = await User.findOneAndUpdate(
    { _id: userId, role: 'resident', status: { $ne: 'PENDING_APPROVAL' } },
    { $set: { status }, $inc: { authVersion: 1 } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new AppError('Resident not found', 404);
  }
  return publicUser(user);
}

export async function createPasswordReset(inputEmail) {
  if (!['development', 'test'].includes(env.nodeEnv)) {
    throw new AppError('Password reset delivery is not configured', 503);
  }

  const user = await User.findOne({ email: inputEmail });
  if (!user) {
    return { accepted: true };
  }

  const resetToken = randomBytes(32).toString('hex');
  user.passwordResetTokenHash = tokenHash(resetToken);
  user.passwordResetExpiresAt = new Date(
    Date.now() + durationInMilliseconds(env.passwordResetTokenExpiry),
  );
  await user.save();

  return { accepted: true, resetToken };
}

export async function resetPassword(resetToken, password) {
  const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
  const user = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash(resetToken),
      passwordResetExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
      },
      $inc: { authVersion: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new AppError('Reset token is invalid or expired', 400);
  }
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select('+passwordHash +authVersion');
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError('Current password is incorrect', 400);
  }
  if (currentPassword === newPassword) {
    throw new AppError('New password must be different from the current password', 400);
  }

  user.passwordHash = await bcrypt.hash(newPassword, PASSWORD_HASH_ROUNDS);
  user.mustChangePassword = false;
  user.authVersion += 1;
  await user.save();
  await RefreshSession.deleteMany({ user: user._id });

  return {
    user: publicUser(user),
    tokens: await createSession(user),
  };
}
