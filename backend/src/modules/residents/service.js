import bcrypt from 'bcrypt';
import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import User from '../auth/model.js';
import { setResidentStatus } from '../auth/service.js';

const PASSWORD_HASH_ROUNDS = 12;

function formatDate(value) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function formatResident(user) {
  const profile = user.residentProfile || {};
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    address: profile.address,
    emergencyContact: profile.emergencyContact
      ? {
          name: profile.emergencyContact.name,
          phone: profile.emergencyContact.phone,
          relationship: profile.emergencyContact.relationship,
        }
      : null,
    roomNumber: profile.roomNumber,
    joiningDate: formatDate(profile.joiningDate),
    leavingDate: formatDate(profile.leavingDate),
    monthlyRent: profile.monthlyRent
      ? new Decimal(profile.monthlyRent.toString()).toFixed(2)
      : undefined,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function toResidentProfile(input) {
  return {
    address: input.address,
    emergencyContact: input.emergencyContact,
    roomNumber: input.roomNumber,
    joiningDate: input.joiningDate ? new Date(`${input.joiningDate}T00:00:00.000Z`) : undefined,
    leavingDate: input.leavingDate ? new Date(`${input.leavingDate}T00:00:00.000Z`) : undefined,
    monthlyRent: input.monthlyRent
      ? mongoose.Types.Decimal128.fromString(new Decimal(input.monthlyRent).toString())
      : undefined,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Resident not found', 404);
  }
}

function assertDateOrder(joiningDate, leavingDate) {
  if (joiningDate && leavingDate && leavingDate < joiningDate) {
    throw new AppError('Leaving date cannot be before joining date', 400);
  }
}

export async function createResident(input) {
  const passwordHash = await bcrypt.hash(
    input.temporaryPassword,
    PASSWORD_HASH_ROUNDS,
  );

  try {
    const user = await User.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: 'resident',
      status: 'ACTIVE',
      mustChangePassword: true,
      residentProfile: toResidentProfile(input),
    });
    return formatResident(user);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An account with this email already exists', 409);
    }
    throw error;
  }
}

export async function listResidents(filters) {
  const query = { role: 'resident' };
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.roomNumber) {
    query['residentProfile.roomNumber'] = filters.roomNumber;
  }
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), 'i');
    query.$or = [{ fullName: search }, { email: search }, { phone: search }];
  }

  const sortDirection = filters.sortOrder === 'asc' ? 1 : -1;
  const sortField =
    filters.sortBy === 'joiningDate' || filters.sortBy === 'roomNumber'
      ? `residentProfile.${filters.sortBy}`
      : filters.sortBy;
  const skip = (filters.page - 1) * filters.limit;
  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ [sortField]: sortDirection, _id: 1 })
      .skip(skip)
      .limit(filters.limit),
    User.countDocuments(query),
  ]);

  return {
    residents: users.map(formatResident),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getResident(residentId) {
  validId(residentId);
  const resident = await User.findOne({
    _id: residentId,
    role: 'resident',
  });
  if (!resident) {
    throw new AppError('Resident not found', 404);
  }
  return formatResident(resident);
}

export async function getOwnProfile(userId) {
  return getResident(userId);
}

export async function updateOwnProfile(userId, input) {
  const resident = await User.findOne({ _id: userId, role: 'resident' });
  if (!resident) {
    throw new AppError('Resident not found', 404);
  }

  if (input.phone !== undefined) {
    resident.phone = input.phone;
  }
  if (input.address !== undefined) {
    resident.set('residentProfile.address', input.address);
  }
  if (input.emergencyContact !== undefined) {
    resident.set(
      'residentProfile.emergencyContact',
      input.emergencyContact || undefined,
    );
  }

  await resident.save();
  return formatResident(resident);
}

export async function updateResident(residentId, input) {
  validId(residentId);
  const resident = await User.findOne({ _id: residentId, role: 'resident' });
  if (!resident) {
    throw new AppError('Resident not found', 404);
  }

  const nextJoiningDate =
    input.joiningDate === undefined
      ? resident.residentProfile?.joiningDate
      : new Date(`${input.joiningDate}T00:00:00.000Z`);
  const nextLeavingDate =
    input.leavingDate === undefined
      ? resident.residentProfile?.leavingDate
      : input.leavingDate === null
        ? null
        : new Date(`${input.leavingDate}T00:00:00.000Z`);
  assertDateOrder(nextJoiningDate, nextLeavingDate);

  try {
    for (const field of ['fullName', 'email', 'phone']) {
      if (input[field] !== undefined) {
        resident[field] = input[field];
      }
    }
    for (const field of ['address', 'emergencyContact', 'roomNumber']) {
      if (input[field] !== undefined) {
        resident.set(
          `residentProfile.${field}`,
          input[field] === null ? undefined : input[field],
        );
      }
    }
    if (input.joiningDate !== undefined) {
      resident.set(
        'residentProfile.joiningDate',
        new Date(`${input.joiningDate}T00:00:00.000Z`),
      );
    }
    if (input.leavingDate !== undefined) {
      resident.set('residentProfile.leavingDate', nextLeavingDate);
    }
    if (input.monthlyRent !== undefined) {
      resident.set(
        'residentProfile.monthlyRent',
        mongoose.Types.Decimal128.fromString(
          new Decimal(input.monthlyRent).toString(),
        ),
      );
    }

    await resident.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An account with this email already exists', 409);
    }
    throw error;
  }
  return formatResident(resident);
}

export async function updateResidentStatus(residentId, status) {
  await setResidentStatus(residentId, status);
  return getResident(residentId);
}
