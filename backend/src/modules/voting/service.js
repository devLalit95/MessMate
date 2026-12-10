import crypto from 'node:crypto';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import FoodFeedback from './feedback.model.js';
import FoodPoll from './poll.model.js';
import PollVote from './vote.model.js';

function startOfDay(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function endOfDay(value) {
  return new Date(`${value}T23:59:59.999Z`);
}

function validId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${label} not found`, 404);
  }
}

function isPollOpenNow(poll, now = new Date()) {
  return (
    poll.status === 'ACTIVE' &&
    now >= poll.startDate &&
    now <= poll.endDate
  );
}

function formatPoll(poll, { voteCounts = null, myVote = null, showResults = false } = {}) {
  const totalVotes = voteCounts
    ? Array.from(voteCounts.values()).reduce((sum, count) => sum + count, 0)
    : 0;

  return {
    id: poll.id,
    title: poll.title,
    description: poll.description,
    mealType: poll.mealType,
    startDate: poll.startDate.toISOString().slice(0, 10),
    endDate: poll.endDate.toISOString().slice(0, 10),
    allowVoteChange: poll.allowVoteChange,
    status: poll.status,
    isOpen: isPollOpenNow(poll),
    resultsPublished: poll.resultsPublished,
    resultsPublishedAt: poll.resultsPublishedAt,
    myVote,
    totalVotes: showResults ? totalVotes : null,
    options: poll.options.map((option) => {
      const votes = showResults ? voteCounts?.get(option.optionId) || 0 : null;
      return {
        optionId: option.optionId,
        label: option.label,
        votes,
      };
    }),
    createdAt: poll.createdAt,
    updatedAt: poll.updatedAt,
  };
}

function formatFeedback(feedback) {
  const resident =
    feedback.resident && typeof feedback.resident === 'object'
      ? feedback.resident
      : null;
  return {
    id: feedback.id,
    residentId: resident?._id?.toString() || feedback.resident?.toString(),
    residentName: resident?.fullName,
    date: feedback.date.toISOString().slice(0, 10),
    mealType: feedback.mealType,
    dishName: feedback.dishName,
    rating: feedback.rating,
    comment: feedback.comment,
    createdAt: feedback.createdAt,
    updatedAt: feedback.updatedAt,
  };
}

function buildDateQuery(filters) {
  const query = {};
  if (filters.date) {
    query.date = startOfDay(filters.date);
  } else if (filters.dateFrom || filters.dateTo) {
    query.date = {};
    if (filters.dateFrom) {
      query.date.$gte = startOfDay(filters.dateFrom);
    }
    if (filters.dateTo) {
      const end = startOfDay(filters.dateTo);
      end.setUTCDate(end.getUTCDate() + 1);
      query.date.$lt = end;
    }
  }
  return query;
}

async function loadVoteCountMaps(pollIds) {
  if (pollIds.length === 0) {
    return new Map();
  }
  const counts = await PollVote.aggregate([
    { $match: { poll: { $in: pollIds } } },
    {
      $group: {
        _id: { poll: '$poll', optionId: '$optionId' },
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map();
  for (const row of counts) {
    const pollId = row._id.poll.toString();
    if (!map.has(pollId)) {
      map.set(pollId, new Map());
    }
    map.get(pollId).set(row._id.optionId, row.count);
  }
  return map;
}

export async function createPoll(input, adminId) {
  const poll = await FoodPoll.create({
    title: input.title,
    description: input.description || undefined,
    mealType: input.mealType || undefined,
    options: input.options.map((label) => ({
      optionId: crypto.randomUUID(),
      label,
    })),
    startDate: startOfDay(input.startDate),
    endDate: endOfDay(input.endDate),
    allowVoteChange: input.allowVoteChange ?? false,
    status: 'ACTIVE',
    createdBy: adminId,
  });

  return formatPoll(poll, { voteCounts: new Map(), showResults: true });
}

export async function listPolls(filters, user) {
  const query = {};
  const isAdmin = user.role === 'admin';
  const now = new Date();

  if (isAdmin) {
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.activeOnly) {
      query.status = 'ACTIVE';
      query.startDate = { $lte: now };
      query.endDate = { $gte: now };
    }
  } else if (filters.activeOnly) {
    query.status = 'ACTIVE';
    query.startDate = { $lte: now };
    query.endDate = { $gte: now };
  } else {
    query.$or = [
      { status: 'ACTIVE', endDate: { $gte: now } },
      { resultsPublished: true },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;
  const [polls, total] = await Promise.all([
    FoodPoll.find(query)
      .sort({ endDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    FoodPoll.countDocuments(query),
  ]);

  const pollIds = polls.map((poll) => poll._id);
  const [voteMaps, ownVotes] = await Promise.all([
    loadVoteCountMaps(pollIds),
    isAdmin
      ? Promise.resolve([])
      : PollVote.find({ poll: { $in: pollIds }, resident: user.id }),
  ]);

  const myVoteMap = new Map(
    ownVotes.map((vote) => [vote.poll.toString(), vote.optionId]),
  );

  return {
    polls: polls.map((poll) =>
      formatPoll(poll, {
        voteCounts: voteMaps.get(poll.id) || new Map(),
        myVote: myVoteMap.get(poll.id) || null,
        showResults: isAdmin || poll.resultsPublished,
      }),
    ),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function updatePoll(pollId, input) {
  validId(pollId, 'Poll');
  const poll = await FoodPoll.findById(pollId);
  if (!poll) {
    throw new AppError('Poll not found', 404);
  }

  if (input.endDate) {
    const nextEnd = endOfDay(input.endDate);
    if (nextEnd < poll.startDate) {
      throw new AppError('End date cannot be before start date', 400);
    }
    poll.endDate = nextEnd;
  }
  if (input.status !== undefined) {
    poll.status = input.status;
  }
  if (input.allowVoteChange !== undefined) {
    poll.allowVoteChange = input.allowVoteChange;
  }

  await poll.save();
  const voteMaps = await loadVoteCountMaps([poll._id]);
  return formatPoll(poll, {
    voteCounts: voteMaps.get(poll.id) || new Map(),
    showResults: true,
  });
}

export async function publishPollResults(pollId) {
  validId(pollId, 'Poll');
  const poll = await FoodPoll.findById(pollId);
  if (!poll) {
    throw new AppError('Poll not found', 404);
  }

  poll.resultsPublished = true;
  poll.resultsPublishedAt = poll.resultsPublishedAt || new Date();
  await poll.save();

  const voteMaps = await loadVoteCountMaps([poll._id]);
  return formatPoll(poll, {
    voteCounts: voteMaps.get(poll.id) || new Map(),
    showResults: true,
  });
}

export async function castVote(pollId, residentId, optionId) {
  validId(pollId, 'Poll');
  const poll = await FoodPoll.findById(pollId);
  if (!poll) {
    throw new AppError('Poll not found', 404);
  }

  const now = new Date();
  if (poll.status !== 'ACTIVE') {
    throw new AppError('Voting is closed for this poll', 400);
  }
  if (now < poll.startDate) {
    throw new AppError('Voting has not started for this poll', 400);
  }
  if (now > poll.endDate) {
    throw new AppError('Voting deadline has passed for this poll', 400);
  }

  const validOption = poll.options.some((option) => option.optionId === optionId);
  if (!validOption) {
    throw new AppError('Selected dish option does not exist in this poll', 400);
  }

  const existingVote = await PollVote.findOne({
    poll: poll._id,
    resident: residentId,
  });

  if (existingVote) {
    if (!poll.allowVoteChange) {
      throw new AppError(
        'Vote changes are not allowed for this poll',
        409,
      );
    }
    existingVote.optionId = optionId;
    existingVote.changedAt = now;
    await existingVote.save();
  } else {
    try {
      await PollVote.create({
        poll: poll._id,
        resident: residentId,
        optionId,
        votedAt: now,
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw new AppError('You have already voted in this poll', 409);
      }
      throw error;
    }
  }

  const voteMaps = await loadVoteCountMaps([poll._id]);
  return formatPoll(poll, {
    voteCounts: voteMaps.get(poll.id) || new Map(),
    myVote: optionId,
    showResults: poll.resultsPublished,
  });
}

export async function submitFeedback(residentId, input) {
  const date = startOfDay(input.date);
  try {
    const feedback = await FoodFeedback.create({
      resident: residentId,
      date,
      mealType: input.mealType,
      dishName: input.dishName || undefined,
      rating: input.rating,
      comment: input.comment || undefined,
    });
    return formatFeedback(feedback);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        'Food feedback has already been submitted for this date and meal type',
        409,
      );
    }
    throw error;
  }
}

export async function listOwnFeedback(residentId, filters) {
  const query = buildDateQuery(filters);
  query.resident = residentId;
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }
  if (filters.rating) {
    query.rating = filters.rating;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    FoodFeedback.find(query)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    FoodFeedback.countDocuments(query),
  ]);

  return {
    feedback: records.map(formatFeedback),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function listFeedbackAndRatings(filters) {
  const query = buildDateQuery(filters);
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }
  if (filters.rating) {
    query.rating = filters.rating;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total, summaryAgg, mealAgg] = await Promise.all([
    FoodFeedback.find(query)
      .populate('resident', 'fullName email')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    FoodFeedback.countDocuments(query),
    FoodFeedback.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalFeedback: { $sum: 1 },
          averageRating: { $avg: '$rating' },
        },
      },
    ]),
    FoodFeedback.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$mealType',
          count: { $sum: 1 },
          averageRating: { $avg: '$rating' },
        },
      },
    ]),
  ]);

  const byMealType = {
    breakfast: { count: 0, averageRating: 0 },
    lunch: { count: 0, averageRating: 0 },
    dinner: { count: 0, averageRating: 0 },
  };
  for (const row of mealAgg) {
    byMealType[row._id] = {
      count: row.count,
      averageRating: Number(row.averageRating.toFixed(2)),
    };
  }

  const overall = summaryAgg[0];
  return {
    feedback: records.map(formatFeedback),
    summary: {
      totalFeedback: overall?.totalFeedback || 0,
      averageRating: overall ? Number(overall.averageRating.toFixed(2)) : 0,
      byMealType,
    },
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}
