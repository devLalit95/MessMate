import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import Attendance from '../attendance/model.js';
import { notifyResident } from '../notifications/service.js';
import Leave from './model.js';

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${label} not found`, 404);
  }
}

function formatLeave(leave) {
  const resident =
    leave.resident && typeof leave.resident === 'object'
      ? leave.resident
      : null;
  return {
    id: leave.id,
    residentId: resident?._id?.toString() || leave.resident?.toString(),
    residentName: resident?.fullName,
    startDate: leave.startDate.toISOString().slice(0, 10),
    endDate: leave.endDate.toISOString().slice(0, 10),
    reason: leave.reason,
    status: leave.status,
    rejectionReason: leave.rejectionReason,
    reviewedAt: leave.reviewedAt,
    cancelledAt: leave.cancelledAt,
    createdAt: leave.createdAt,
    updatedAt: leave.updatedAt,
  };
}

async function assertNoOverlap(residentId, startDate, endDate) {
  const overlap = await Leave.findOne({
    resident: residentId,
    status: { $in: ['PENDING', 'APPROVED'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  });
  if (overlap) {
    throw new AppError(
      'An overlapping pending or approved leave request already exists',
      409,
    );
  }
}

function buildListQuery(filters) {
  const query = {};
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.residentId) {
    validId(filters.residentId, 'Resident');
    query.resident = filters.residentId;
  }
  if (filters.startDate || filters.endDate) {
    if (filters.startDate) {
      query.endDate = { $gte: dateValue(filters.startDate) };
    }
    if (filters.endDate) {
      query.startDate = {
        ...(query.startDate || {}),
        $lte: dateValue(filters.endDate),
      };
    }
  }
  return query;
}

export async function createLeave(residentId, input) {
  const startDate = dateValue(input.startDate);
  const endDate = dateValue(input.endDate);
  await assertNoOverlap(residentId, startDate, endDate);

  const leave = await Leave.create({
    resident: residentId,
    startDate,
    endDate,
    reason: input.reason,
  });
  return formatLeave(leave);
}

export async function listOwnLeaves(residentId, filters) {
  const query = buildListQuery(filters);
  query.resident = residentId;
  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Leave.find(query)
      .sort({ startDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Leave.countDocuments(query),
  ]);
  return {
    leaves: records.map(formatLeave),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function listLeaves(filters) {
  const query = buildListQuery(filters);
  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Leave.find(query)
      .populate('resident', 'fullName email')
      .sort({ startDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Leave.countDocuments(query),
  ]);
  return {
    leaves: records.map(formatLeave),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function approveLeave(leaveId, adminId) {
  validId(leaveId, 'Leave');
  const leave = await Leave.findById(leaveId);
  if (!leave) {
    throw new AppError('Leave application not found', 404);
  }
  if (leave.status !== 'PENDING') {
    throw new AppError('Only pending leave applications can be approved', 400);
  }

  leave.status = 'APPROVED';
  leave.reviewedBy = adminId;
  leave.reviewedAt = new Date();
  leave.rejectionReason = undefined;
  await leave.save();

  const attendanceRecords = await Attendance.find({
    resident: leave.resident,
    date: { $gte: leave.startDate, $lte: leave.endDate },
  });
  for (const attendance of attendanceRecords) {
    attendance.status = 'ABSENT';
    attendance.source = 'ADMIN';
    attendance.correctionReason =
      'Resident is on an approved leave for this meal date';
    attendance.correctedBy = adminId;
    attendance.correctionHistory.push({
      status: 'ABSENT',
      reason: attendance.correctionReason,
      correctedBy: adminId,
    });
  }
  if (attendanceRecords.length > 0) {
    await Promise.all(attendanceRecords.map((attendance) => attendance.save()));
  }

  await notifyResident({
    recipientId: leave.resident,
    type: 'LEAVE_UPDATE',
    title: 'Leave application approved',
    message: `Your leave from ${leave.startDate.toISOString().slice(0, 10)} to ${leave.endDate.toISOString().slice(0, 10)} has been approved.`,
    referenceId: leave.id,
    referenceModel: 'Leave',
    createdBy: adminId,
  });

  return formatLeave(leave);
}

export async function rejectLeave(leaveId, reason, adminId) {
  validId(leaveId, 'Leave');
  const leave = await Leave.findById(leaveId);
  if (!leave) {
    throw new AppError('Leave application not found', 404);
  }
  if (leave.status !== 'PENDING') {
    throw new AppError('Only pending leave applications can be rejected', 400);
  }

  leave.status = 'REJECTED';
  leave.rejectionReason = reason;
  leave.reviewedBy = adminId;
  leave.reviewedAt = new Date();
  await leave.save();

  await notifyResident({
    recipientId: leave.resident,
    type: 'LEAVE_UPDATE',
    title: 'Leave application rejected',
    message: `Your leave from ${leave.startDate.toISOString().slice(0, 10)} to ${leave.endDate.toISOString().slice(0, 10)} was rejected: ${reason}`,
    referenceId: leave.id,
    referenceModel: 'Leave',
    createdBy: adminId,
  });

  return formatLeave(leave);
}

export async function cancelLeave(leaveId, residentId) {
  validId(leaveId, 'Leave');
  const leave = await Leave.findOne({
    _id: leaveId,
    resident: residentId,
  });
  if (!leave) {
    throw new AppError('Leave application not found', 404);
  }
  if (leave.status !== 'PENDING') {
    throw new AppError('Only pending leave applications can be cancelled', 400);
  }

  leave.status = 'CANCELLED';
  leave.cancelledAt = new Date();
  await leave.save();
  return formatLeave(leave);
}
