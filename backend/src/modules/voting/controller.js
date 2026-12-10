import asyncHandler from '../../utils/asyncHandler.js';
import * as votingService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const createPoll = asyncHandler(async (req, res) => {
  const poll = await votingService.createPoll(req.body, req.user.id);
  return success(res, 'Food poll created successfully', { poll }, null, 201);
});

export const listPolls = asyncHandler(async (req, res) => {
  const result = await votingService.listPolls(req.validatedQuery, req.user);
  return success(
    res,
    'Food polls retrieved successfully',
    { polls: result.polls },
    result.meta,
  );
});

export const updatePoll = asyncHandler(async (req, res) => {
  const poll = await votingService.updatePoll(req.params.pollId, req.body);
  return success(res, 'Food poll updated successfully', { poll });
});

export const publishPollResults = asyncHandler(async (req, res) => {
  const poll = await votingService.publishPollResults(req.params.pollId);
  return success(res, 'Poll results published successfully', { poll });
});

export const castVote = asyncHandler(async (req, res) => {
  const poll = await votingService.castVote(
    req.params.pollId,
    req.user.id,
    req.body.optionId,
  );
  return success(res, 'Vote recorded successfully', { poll });
});

export const submitFeedback = asyncHandler(async (req, res) => {
  const feedback = await votingService.submitFeedback(req.user.id, req.body);
  return success(
    res,
    'Food feedback submitted successfully',
    { feedback },
    null,
    201,
  );
});

export const listOwnFeedback = asyncHandler(async (req, res) => {
  const result = await votingService.listOwnFeedback(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Food feedback retrieved successfully',
    { feedback: result.feedback },
    result.meta,
  );
});

export const listFeedback = asyncHandler(async (req, res) => {
  const result = await votingService.listFeedbackAndRatings(req.validatedQuery);
  return success(
    res,
    'Food feedback and ratings retrieved successfully',
    { feedback: result.feedback, summary: result.summary },
    result.meta,
  );
});
