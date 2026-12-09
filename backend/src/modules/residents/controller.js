import asyncHandler from '../../utils/asyncHandler.js';
import * as residentService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const createResident = asyncHandler(async (req, res) => {
  const resident = await residentService.createResident(req.body);
  return success(res, 'Resident created successfully', { resident }, null, 201);
});

export const listResidents = asyncHandler(async (req, res) => {
  const result = await residentService.listResidents(req.validatedQuery);
  return success(
    res,
    'Residents retrieved successfully',
    { residents: result.residents },
    result.meta,
  );
});

export const getResident = asyncHandler(async (req, res) => {
  const resident = await residentService.getResident(req.params.residentId);
  return success(res, 'Resident retrieved successfully', { resident });
});

export const updateResident = asyncHandler(async (req, res) => {
  const resident = await residentService.updateResident(
    req.params.residentId,
    req.body,
  );
  return success(res, 'Resident updated successfully', { resident });
});

export const updateResidentStatus = asyncHandler(async (req, res) => {
  const resident = await residentService.updateResidentStatus(
    req.params.residentId,
    req.body.status,
  );
  return success(res, 'Resident status updated successfully', { resident });
});

export const getOwnProfile = asyncHandler(async (req, res) => {
  const resident = await residentService.getOwnProfile(req.user.id);
  return success(res, 'Resident profile retrieved successfully', { resident });
});

export const updateOwnProfile = asyncHandler(async (req, res) => {
  const resident = await residentService.updateOwnProfile(req.user.id, req.body);
  return success(res, 'Resident profile updated successfully', { resident });
});
