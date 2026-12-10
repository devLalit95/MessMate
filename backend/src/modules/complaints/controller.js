import asyncHandler from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
import * as complaintService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const createComplaint = asyncHandler(async (req, res) => {
  const complaint = await complaintService.createComplaint(
    req.body,
    req.user.id,
    req.files || [],
  );
  return success(res, 'Complaint submitted successfully', { complaint }, null, 201);
});

export const listOwnComplaints = asyncHandler(async (req, res) => {
  const result = await complaintService.listOwnComplaints(
    req.validatedQuery,
    req.user.id,
  );
  return success(
    res,
    'Your complaints were retrieved successfully',
    { complaints: result.complaints },
    result.meta,
  );
});

export const listComplaints = asyncHandler(async (req, res) => {
  const result = await complaintService.listAllComplaints(req.validatedQuery);
  return success(
    res,
    'Complaints retrieved successfully',
    { complaints: result.complaints },
    result.meta,
  );
});

export const getComplaint = asyncHandler(async (req, res) => {
  const complaint = await complaintService.getComplaint(
    req.params.complaintId,
    req.user.id,
    req.user.role,
  );
  return success(res, 'Complaint retrieved successfully', { complaint });
});

export const updateComplaint = asyncHandler(async (req, res) => {
  const complaint = await complaintService.updateComplaint(
    req.params.complaintId,
    req.body,
    req.user.id,
  );
  return success(res, 'Complaint updated successfully', { complaint });
});

export const submitFeedback = asyncHandler(async (req, res) => {
  const complaint = await complaintService.submitFeedback(
    req.params.complaintId,
    req.user.id,
    req.body.comment,
  );
  return success(res, 'Complaint feedback submitted successfully', { complaint });
});

export const downloadComplaintImage = asyncHandler(async (req, res, next) => {
  const image = await complaintService.getComplaintImage(
    req.params.complaintId,
    req.params.imageId,
    req.user.id,
    req.user.role,
  );
  res.type(image.mimeType);
  res.set('Cache-Control', 'private, no-store');
  return res.download(image.path, image.originalName, (error) => {
    if (error) {
      return next(error);
    }
    return undefined;
  });
});

export const handleUploadError = (error, _req, _res, next) => {
  if (error?.name === 'MulterError') {
    return next(new AppError(error.message, 400));
  }
  return next(error);
};
