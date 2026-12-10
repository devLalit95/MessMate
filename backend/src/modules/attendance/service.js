import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import Meal from '../meals/model.js';
import Leave from '../leave/model.js';
import Attendance from './model.js';

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${label} not found`, 404);
  }
}

function cutoffDate(meal) {
  const date = new Date(meal.date);
  const [hours, minutes] = meal.startTime.split(':').map(Number);
  date.setUTCHours(hours, minutes, 0, 0);
  return date;
}

function formatAttendance(attendance) {
  const resident =
    attendance.resident && typeof attendance.resident === 'object'
      ? attendance.resident
      : null;
  return {
    id: attendance.id,
    residentId: resident?._id?.toString() || attendance.resident?.toString(),
    residentName: resident?.fullName,
    mealId: attendance.meal?.toString(),
    date: attendance.date.toISOString().slice(0, 10),
    mealType: attendance.mealType,
    status: attendance.status,
    source: attendance.source,
    markedAt: attendance.markedAt,
    cancelledAt: attendance.cancelledAt,
    correctionReason: attendance.correctionReason,
    correctedBy: attendance.correctedBy?.toString(),
    correctionHistory: attendance.correctionHistory || [],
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

async function findPublishedMeal(mealId) {
  validId(mealId, 'Meal');
  const meal = await Meal.findOne({
    _id: mealId,
    status: 'PUBLISHED',
  });
  if (!meal) {
    throw new AppError('Published meal not found', 404);
  }
  return meal;
}

export async function markAttendance(residentId, mealId) {
  const meal = await findPublishedMeal(mealId);
  const approvedLeave = await Leave.findOne({
    resident: residentId,
    status: 'APPROVED',
    startDate: { $lte: meal.date },
    endDate: { $gte: meal.date },
  });
  if (approvedLeave) {
    throw new AppError(
      'Attendance cannot be marked during approved leave',
      409,
    );
  }
  if (new Date() >= cutoffDate(meal)) {
    throw new AppError('Attendance cannot be changed after the meal cutoff', 400);
  }

  try {
    const attendance = await Attendance.create({
      resident: residentId,
      meal: meal.id,
      date: meal.date,
      mealType: meal.mealType,
      status: 'PRESENT',
      source: 'RESIDENT',
      markedAt: new Date(),
    });
    return formatAttendance(attendance);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Attendance has already been marked for this meal', 409);
    }
    throw error;
  }
}

export async function cancelAttendance(residentId, mealId) {
  const meal = await findPublishedMeal(mealId);
  if (new Date() >= cutoffDate(meal)) {
    throw new AppError('Attendance cannot be changed after the meal cutoff', 400);
  }

  validId(mealId, 'Meal');
  const attendance = await Attendance.findOne({
    resident: residentId,
    meal: mealId,
  });
  if (!attendance) {
    throw new AppError('Attendance record not found', 404);
  }
  attendance.status = 'CANCELLED';
  attendance.cancelledAt = new Date();
  await attendance.save();
  return formatAttendance(attendance);
}

export async function listOwnAttendance(residentId, filters) {
  validId(residentId, 'Resident');
  const query = buildDateQuery(filters);
  query.resident = residentId;
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }
  if (filters.status) {
    query.status = filters.status;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Attendance.find(query)
      .sort({ date: -1, mealType: 1 })
      .skip(skip)
      .limit(filters.limit),
    Attendance.countDocuments(query),
  ]);
  return {
    attendance: records.map(formatAttendance),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function listAttendance(filters) {
  const query = buildDateQuery(filters);
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.residentId) {
    validId(filters.residentId, 'Resident');
    query.resident = filters.residentId;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total, statusCounts] = await Promise.all([
    Attendance.find(query)
      .populate('resident', 'fullName email')
      .sort({ date: -1, mealType: 1 })
      .skip(skip)
      .limit(filters.limit),
    Attendance.countDocuments(query),
    Attendance.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const summary = { PRESENT: 0, ABSENT: 0, CANCELLED: 0 };
  for (const item of statusCounts) {
    summary[item._id] = item.count;
  }

  return {
    attendance: records.map(formatAttendance),
    summary,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function correctAttendance(attendanceId, input, adminId) {
  validId(attendanceId, 'Attendance');
  const attendance = await Attendance.findById(attendanceId);
  if (!attendance) {
    throw new AppError('Attendance record not found', 404);
  }

  attendance.correctionHistory.push({
    status: input.status,
    reason: input.reason,
    correctedBy: adminId,
  });
  attendance.status = input.status;
  attendance.source = 'ADMIN';
  attendance.correctionReason = input.reason;
  attendance.correctedBy = adminId;
  if (input.status === 'CANCELLED') {
    attendance.cancelledAt = new Date();
  } else {
    attendance.cancelledAt = undefined;
  }
  await attendance.save();
  return formatAttendance(attendance);
}
