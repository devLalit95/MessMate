import asyncHandler from '../../utils/asyncHandler.js';
import * as attendanceService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const markAttendance = asyncHandler(async (req, res) => {
  const attendance = await attendanceService.markAttendance(
    req.user.id,
    req.params.mealId,
  );
  return success(
    res,
    'Attendance marked successfully',
    { attendance },
    null,
    201,
  );
});

export const cancelAttendance = asyncHandler(async (req, res) => {
  const attendance = await attendanceService.cancelAttendance(
    req.user.id,
    req.params.mealId,
  );
  return success(res, 'Attendance cancelled successfully', { attendance });
});

export const getOwnAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.listOwnAttendance(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Attendance history retrieved successfully',
    { attendance: result.attendance },
    result.meta,
  );
});

export const listAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.listAttendance(req.validatedQuery);
  return success(
    res,
    'Attendance records retrieved successfully',
    { attendance: result.attendance, summary: result.summary },
    result.meta,
  );
});

export const correctAttendance = asyncHandler(async (req, res) => {
  const attendance = await attendanceService.correctAttendance(
    req.params.attendanceId,
    req.body,
    req.user.id,
  );
  return success(res, 'Attendance corrected successfully', { attendance });
});
