import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import GuestMealConfig from './config.model.js';
import GuestMeal from './model.js';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];

function decimal(value) {
  return mongoose.Types.Decimal128.fromString(new Decimal(value).toFixed(2));
}

function decimalText(value) {
  return value ? new Decimal(value.toString()).toFixed(2) : '0.00';
}

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${label} not found`, 404);
  }
}

function periodBounds(periodMonth) {
  const [year, month] = periodMonth.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  if (start.getUTCMonth() !== month - 1) {
    throw new AppError('Invalid reporting period', 400);
  }
  return { start, end };
}

function formatConfig(config) {
  return {
    breakfastRate: decimalText(config?.breakfastRate),
    lunchRate: decimalText(config?.lunchRate),
    dinnerRate: decimalText(config?.dinnerRate),
    updatedAt: config?.updatedAt || null,
  };
}

function rateForMealType(config, mealType) {
  const key = `${mealType}Rate`;
  return new Decimal(config?.[key] ? config[key].toString() : '0.00');
}

function formatGuestMeal(request) {
  const resident =
    request.resident && typeof request.resident === 'object'
      ? request.resident
      : null;
  return {
    id: request.id,
    residentId: resident?._id?.toString() || request.resident?.toString(),
    residentName: resident?.fullName,
    date: request.date.toISOString().slice(0, 10),
    mealType: request.mealType,
    guestCount: request.guestCount,
    notes: request.notes,
    status: request.status,
    unitRate: decimalText(request.unitRate),
    totalCharge: decimalText(request.totalCharge),
    rejectionReason: request.rejectionReason,
    reviewedBy: request.reviewedBy?.toString(),
    reviewedAt: request.reviewedAt,
    cancelledAt: request.cancelledAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}

function buildDateQuery(filters) {
  const query = {};
  if (filters.date) {
    query.date = dateValue(filters.date);
  } else if (filters.dateFrom || filters.dateTo) {
    query.date = {};
    if (filters.dateFrom) {
      query.date.$gte = dateValue(filters.dateFrom);
    }
    if (filters.dateTo) {
      const end = dateValue(filters.dateTo);
      end.setUTCDate(end.getUTCDate() + 1);
      query.date.$lt = end;
    }
  }
  return query;
}

function buildListQuery(filters) {
  const query = buildDateQuery(filters);
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }
  if (filters.residentId) {
    validId(filters.residentId, 'Resident');
    query.resident = filters.residentId;
  }
  return query;
}

export async function getActiveConfig() {
  const config = await GuestMealConfig.findOne().sort({ createdAt: -1 });
  return formatConfig(config);
}

export async function updateConfig(input, adminId) {
  const config = await GuestMealConfig.create({
    breakfastRate: decimal(input.breakfastRate),
    lunchRate: decimal(input.lunchRate),
    dinnerRate: decimal(input.dinnerRate),
    updatedBy: adminId,
  });
  return formatConfig(config);
}

export async function createGuestMeal(residentId, input) {
  const date = dateValue(input.date);
  const existing = await GuestMeal.findOne({
    resident: residentId,
    date,
    mealType: input.mealType,
    status: { $in: ['PENDING', 'APPROVED'] },
  });
  if (existing) {
    throw new AppError(
      'An active guest meal request already exists for this date and meal type',
      409,
    );
  }

  const config = await GuestMealConfig.findOne().sort({ createdAt: -1 });
  const unitRate = rateForMealType(config, input.mealType);
  const totalCharge = unitRate.mul(input.guestCount);

  try {
    const guestMeal = await GuestMeal.create({
      resident: residentId,
      date,
      mealType: input.mealType,
      guestCount: input.guestCount,
      notes: input.notes || undefined,
      unitRate: decimal(unitRate),
      totalCharge: decimal(totalCharge),
    });
    return formatGuestMeal(guestMeal);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        'An active guest meal request already exists for this date and meal type',
        409,
      );
    }
    throw error;
  }
}

export async function listOwnGuestMeals(residentId, filters) {
  const query = buildListQuery(filters);
  query.resident = residentId;
  const skip = (filters.page - 1) * filters.limit;

  const [records, total] = await Promise.all([
    GuestMeal.find(query)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    GuestMeal.countDocuments(query),
  ]);

  return {
    guestMeals: records.map(formatGuestMeal),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function cancelGuestMeal(guestMealId, residentId) {
  validId(guestMealId, 'Guest meal request');
  const guestMeal = await GuestMeal.findOne({
    _id: guestMealId,
    resident: residentId,
  });
  if (!guestMeal) {
    throw new AppError('Guest meal request not found', 404);
  }
  if (guestMeal.status !== 'PENDING') {
    throw new AppError(
      'Only pending guest meal requests can be cancelled',
      400,
    );
  }

  guestMeal.status = 'CANCELLED';
  guestMeal.cancelledAt = new Date();
  await guestMeal.save();
  return formatGuestMeal(guestMeal);
}

export async function listGuestMeals(filters) {
  const query = buildListQuery(filters);
  const skip = (filters.page - 1) * filters.limit;

  const [records, total] = await Promise.all([
    GuestMeal.find(query)
      .populate('resident', 'fullName email')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    GuestMeal.countDocuments(query),
  ]);

  return {
    guestMeals: records.map(formatGuestMeal),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function approveGuestMeal(guestMealId, adminId) {
  validId(guestMealId, 'Guest meal request');
  const guestMeal = await GuestMeal.findById(guestMealId).populate(
    'resident',
    'fullName email',
  );
  if (!guestMeal) {
    throw new AppError('Guest meal request not found', 404);
  }
  if (guestMeal.status !== 'PENDING') {
    throw new AppError(
      'Only pending guest meal requests can be approved',
      400,
    );
  }

  const config = await GuestMealConfig.findOne().sort({ createdAt: -1 });
  const unitRate = rateForMealType(config, guestMeal.mealType);
  const totalCharge = unitRate.mul(guestMeal.guestCount);

  guestMeal.status = 'APPROVED';
  guestMeal.unitRate = decimal(unitRate);
  guestMeal.totalCharge = decimal(totalCharge);
  guestMeal.reviewedBy = adminId;
  guestMeal.reviewedAt = new Date();
  guestMeal.rejectionReason = undefined;
  await guestMeal.save();

  return formatGuestMeal(guestMeal);
}

export async function rejectGuestMeal(guestMealId, reason, adminId) {
  validId(guestMealId, 'Guest meal request');
  const guestMeal = await GuestMeal.findById(guestMealId).populate(
    'resident',
    'fullName email',
  );
  if (!guestMeal) {
    throw new AppError('Guest meal request not found', 404);
  }
  if (guestMeal.status !== 'PENDING') {
    throw new AppError(
      'Only pending guest meal requests can be rejected',
      400,
    );
  }

  guestMeal.status = 'REJECTED';
  guestMeal.rejectionReason = reason;
  guestMeal.reviewedBy = adminId;
  guestMeal.reviewedAt = new Date();
  await guestMeal.save();

  return formatGuestMeal(guestMeal);
}

export async function getDailyCounts(filters) {
  const query = buildDateQuery(filters);
  if (!filters.date && !filters.dateFrom && !filters.dateTo) {
    query.date = dateValue(new Date().toISOString().slice(0, 10));
  }
  query.status = { $in: ['PENDING', 'APPROVED'] };

  const records = await GuestMeal.find(query).sort({ date: 1, mealType: 1 });
  const byDate = new Map();
  const totals = {
    approvedGuests: 0,
    pendingGuests: 0,
    approvedRequests: 0,
    pendingRequests: 0,
    byMealType: {
      breakfast: { approvedGuests: 0, pendingGuests: 0 },
      lunch: { approvedGuests: 0, pendingGuests: 0 },
      dinner: { approvedGuests: 0, pendingGuests: 0 },
    },
  };

  for (const record of records) {
    const day = record.date.toISOString().slice(0, 10);
    if (!byDate.has(day)) {
      byDate.set(day, {
        date: day,
        approvedGuests: 0,
        pendingGuests: 0,
        byMealType: {
          breakfast: { approvedGuests: 0, pendingGuests: 0 },
          lunch: { approvedGuests: 0, pendingGuests: 0 },
          dinner: { approvedGuests: 0, pendingGuests: 0 },
        },
      });
    }
    const dayEntry = byDate.get(day);
    if (record.status === 'APPROVED') {
      dayEntry.approvedGuests += record.guestCount;
      dayEntry.byMealType[record.mealType].approvedGuests += record.guestCount;
      totals.approvedGuests += record.guestCount;
      totals.approvedRequests += 1;
      totals.byMealType[record.mealType].approvedGuests += record.guestCount;
    } else {
      dayEntry.pendingGuests += record.guestCount;
      dayEntry.byMealType[record.mealType].pendingGuests += record.guestCount;
      totals.pendingGuests += record.guestCount;
      totals.pendingRequests += 1;
      totals.byMealType[record.mealType].pendingGuests += record.guestCount;
    }
  }

  return {
    dailyCounts: Array.from(byDate.values()),
    totals,
  };
}

export async function getReport(filters) {
  const query = {};
  if (filters.periodMonth) {
    const { start, end } = periodBounds(filters.periodMonth);
    query.date = { $gte: start, $lte: end };
  } else {
    Object.assign(query, buildDateQuery(filters));
  }

  if (filters.residentId) {
    validId(filters.residentId, 'Resident');
    query.resident = filters.residentId;
  }
  query.status = filters.status || 'APPROVED';

  const records = await GuestMeal.find(query)
    .populate('resident', 'fullName email')
    .sort({ date: 1, mealType: 1 });

  let totalGuests = 0;
  let totalCharges = new Decimal(0);
  const byMealType = Object.fromEntries(
    MEAL_TYPES.map((type) => [
      type,
      { requests: 0, guests: 0, totalCharges: '0.00' },
    ]),
  );
  const mealChargeSums = {
    breakfast: new Decimal(0),
    lunch: new Decimal(0),
    dinner: new Decimal(0),
  };
  const residentMap = new Map();

  for (const record of records) {
    const charge = new Decimal(decimalText(record.totalCharge));
    totalGuests += record.guestCount;
    totalCharges = totalCharges.plus(charge);

    byMealType[record.mealType].requests += 1;
    byMealType[record.mealType].guests += record.guestCount;
    mealChargeSums[record.mealType] =
      mealChargeSums[record.mealType].plus(charge);

    const resident =
      record.resident && typeof record.resident === 'object'
        ? record.resident
        : null;
    const residentId = resident?._id?.toString() || record.resident?.toString();
    if (!residentMap.has(residentId)) {
      residentMap.set(residentId, {
        residentId,
        residentName: resident?.fullName || 'Resident',
        requests: 0,
        guests: 0,
        chargeSum: new Decimal(0),
      });
    }
    const entry = residentMap.get(residentId);
    entry.requests += 1;
    entry.guests += record.guestCount;
    entry.chargeSum = entry.chargeSum.plus(charge);
  }

  for (const type of MEAL_TYPES) {
    byMealType[type].totalCharges = mealChargeSums[type].toFixed(2);
  }

  const byResident = Array.from(residentMap.values())
    .map((entry) => ({
      residentId: entry.residentId,
      residentName: entry.residentName,
      requests: entry.requests,
      guests: entry.guests,
      totalCharges: entry.chargeSum.toFixed(2),
    }))
    .sort((a, b) => a.residentName.localeCompare(b.residentName));

  return {
    filters: {
      periodMonth: filters.periodMonth || null,
      dateFrom: filters.dateFrom || null,
      dateTo: filters.dateTo || null,
      status: query.status,
    },
    summary: {
      totalRequests: records.length,
      totalGuests,
      totalCharges: totalCharges.toFixed(2),
    },
    byMealType,
    byResident,
  };
}
