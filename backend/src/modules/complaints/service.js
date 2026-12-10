import crypto from 'node:crypto';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import logger from '../../utils/logger.js';
import { notifyResident } from '../notifications/service.js';
import Complaint from './model.js';

const imageTypes = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

export const complaintUploadDirectory = path.resolve(
  process.env.COMPLAINT_UPLOAD_DIR ||
    path.join(process.cwd(), 'storage', 'private', 'complaints'),
);

function validId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Complaint not found', 404);
  }
}

function personValue(person) {
  if (!person) {
    return undefined;
  }
  if (typeof person === 'object' && person.fullName) {
    return {
      id: person.id,
      fullName: person.fullName,
      email: person.email,
    };
  }
  return person.toString();
}

function formatComplaint(complaint) {
  return {
    id: complaint.id,
    complaintId: complaint.complaintId,
    resident: personValue(complaint.resident),
    category: complaint.category,
    description: complaint.description,
    status: complaint.status,
    priority: complaint.priority,
    assignedStaff: complaint.assignedStaff,
    resolutionNotes: complaint.resolutionNotes,
    images: complaint.images.map((image) => ({
      id: image.imageId,
      originalName: image.originalName,
      mimeType: image.mimeType,
      size: image.size,
      uploadedAt: image.uploadedAt,
    })),
    statusHistory: complaint.statusHistory.map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      priority: entry.priority,
      assignedStaff: entry.assignedStaff,
      resolutionNotes: entry.resolutionNotes,
      changedBy: personValue(entry.changedBy),
      changedAt: entry.changedAt,
    })),
    feedback: complaint.feedback
      ? {
          comment: complaint.feedback.comment,
          submittedBy: personValue(complaint.feedback.submittedBy),
          submittedAt: complaint.feedback.submittedAt,
        }
      : null,
    statusChangedAt: complaint.statusChangedAt,
    resolvedAt: complaint.resolvedAt,
    closedAt: complaint.closedAt,
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
  };
}

async function populateComplaint(complaint) {
  await complaint.populate([
    { path: 'resident', select: 'fullName email' },
    { path: 'statusHistory.changedBy', select: 'fullName email' },
    { path: 'feedback.submittedBy', select: 'fullName email' },
  ]);
  return complaint;
}

async function findComplaint(complaintId) {
  validId(complaintId);
  const complaint = await Complaint.findById(complaintId);
  if (!complaint) {
    throw new AppError('Complaint not found', 404);
  }
  return complaint;
}

function authorizeComplaint(complaint, userId, role) {
  if (role !== 'admin' && complaint.resident.toString() !== userId) {
    throw new AppError('Complaint not found', 404);
  }
}

async function removeStoredImages(images) {
  await Promise.all(
    images.map(async (image) => {
      try {
        await unlink(path.join(complaintUploadDirectory, image.storageKey));
      } catch (error) {
        if (error.code !== 'ENOENT') {
          logger.error('Failed to clean up complaint image', {
            path: path.join(complaintUploadDirectory, image.storageKey),
            error: error.message,
          });
        }
      }
    }),
  );
}

export async function createComplaint(input, residentId, files = []) {
  const now = new Date();
  const images = [];
  let complaint;
  try {
    if (files.length > 0) {
      await mkdir(complaintUploadDirectory, { recursive: true, mode: 0o700 });
    }
    for (const file of files) {
      const extension = imageTypes.get(file.mimetype);
      if (!extension) {
        throw new AppError('Only JPEG, PNG, or WebP images are allowed', 400);
      }
      const storageKey = `${crypto.randomUUID()}${extension}`;
      const image = {
        imageId: crypto.randomUUID(),
        storageKey,
        originalName: path.basename(file.originalname.replaceAll('\\', '/')).slice(0, 255),
        mimeType: file.mimetype,
        size: file.size,
        uploadedAt: now,
      };
      images.push(image);
      await writeFile(path.join(complaintUploadDirectory, storageKey), file.buffer, {
        flag: 'wx',
        mode: 0o600,
      });
    }
    complaint = await Complaint.create({
      complaintId: `CMP-${crypto.randomUUID()}`,
      resident: residentId,
      category: input.category,
      description: input.description,
      status: 'SUBMITTED',
      priority: 'MEDIUM',
      images,
      statusChangedAt: now,
      statusHistory: [{
        fromStatus: null,
        toStatus: 'SUBMITTED',
        priority: 'MEDIUM',
        changedBy: residentId,
        changedAt: now,
      }],
    });
  } catch (error) {
    await removeStoredImages(images);
    throw error;
  }
  return formatComplaint(complaint);
}

async function listComplaints(query, residentId) {
  const filters = {};
  if (residentId) {
    filters.resident = residentId;
  }
  for (const field of ['status', 'category', 'priority']) {
    if (query[field]) {
      filters[field] = query[field];
    }
  }
  const skip = (query.page - 1) * query.limit;
  const [complaints, total] = await Promise.all([
    Complaint.find(filters)
      .populate('resident', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    Complaint.countDocuments(filters),
  ]);
  return {
    complaints: complaints.map(formatComplaint),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  };
}

export async function listOwnComplaints(query, residentId) {
  return listComplaints(query, residentId);
}

export async function listAllComplaints(query) {
  return listComplaints(query);
}

export async function getComplaint(complaintId, userId, role) {
  const complaint = await findComplaint(complaintId);
  authorizeComplaint(complaint, userId, role);
  await populateComplaint(complaint);
  return formatComplaint(complaint);
}

export async function updateComplaint(complaintId, input, adminId) {
  const complaint = await findComplaint(complaintId);
  const previousStatus = complaint.status;
  let changed = false;
  for (const field of ['status', 'priority', 'assignedStaff', 'resolutionNotes']) {
    if (input[field] === undefined) {
      continue;
    }
    const nextValue = input[field] || undefined;
    const currentValue = complaint[field] || undefined;
    if (nextValue !== currentValue) {
      complaint[field] = nextValue;
      changed = true;
    }
  }
  if (changed) {
    const now = new Date();
    if (complaint.status !== previousStatus) {
      complaint.statusChangedAt = now;
      if (complaint.status === 'RESOLVED') {
        complaint.resolvedAt = now;
      }
      if (complaint.status === 'CLOSED') {
        complaint.closedAt = now;
      }
    }
    complaint.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: complaint.status,
      priority: complaint.priority,
      assignedStaff: complaint.assignedStaff,
      resolutionNotes: complaint.resolutionNotes,
      changedBy: adminId,
      changedAt: now,
    });
    await complaint.save();
    await notifyResident({
      recipientId: complaint.resident,
      type: 'COMPLAINT_UPDATE',
      title: `Complaint ${complaint.complaintId} updated`,
      message: `Your ${complaint.category.toLowerCase().replaceAll('_', ' ')} complaint is now ${complaint.status.replaceAll('_', ' ')} (priority: ${complaint.priority}).${complaint.resolutionNotes ? ` Notes: ${complaint.resolutionNotes}` : ''}`,
      referenceId: complaint.id,
      referenceModel: 'Complaint',
      createdBy: adminId,
    });
  }
  await populateComplaint(complaint);
  return formatComplaint(complaint);
}

export async function submitFeedback(complaintId, residentId, comment) {
  const complaint = await findComplaint(complaintId);
  authorizeComplaint(complaint, residentId, 'resident');
  if (!['RESOLVED', 'CLOSED'].includes(complaint.status)) {
    throw new AppError('Feedback can only be submitted after resolution', 400);
  }
  if (complaint.feedback) {
    throw new AppError('Feedback has already been submitted for this complaint', 409);
  }
  const updatedComplaint = await Complaint.findOneAndUpdate(
    {
      _id: complaint._id,
      resident: residentId,
      status: { $in: ['RESOLVED', 'CLOSED'] },
      'feedback.comment': { $exists: false },
    },
    {
      $set: {
        feedback: {
          comment,
          submittedBy: residentId,
          submittedAt: new Date(),
        },
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updatedComplaint) {
    const currentComplaint = await findComplaint(complaintId);
    if (currentComplaint.feedback) {
      throw new AppError('Feedback has already been submitted for this complaint', 409);
    }
    throw new AppError('Feedback can only be submitted after resolution', 400);
  }
  await populateComplaint(updatedComplaint);
  return formatComplaint(updatedComplaint);
}

export async function getComplaintImage(complaintId, imageId, userId, role) {
  const complaint = await findComplaint(complaintId);
  authorizeComplaint(complaint, userId, role);
  const image = complaint.images.find((item) => item.imageId === imageId);
  if (!image) {
    throw new AppError('Complaint image not found', 404);
  }
  const filePath = path.join(complaintUploadDirectory, image.storageKey);
  try {
    await access(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError('Complaint image file not found', 404);
    }
    throw error;
  }
  return {
    path: filePath,
    originalName: image.originalName,
    mimeType: image.mimeType,
  };
}
