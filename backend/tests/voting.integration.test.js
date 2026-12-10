import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: FoodPoll },
  { default: PollVote },
  { default: FoodFeedback },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/voting/poll.model.js'),
  import('../src/modules/voting/vote.model.js'),
  import('../src/modules/voting/feedback.model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_VOTING_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_voting_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Voting User',
    email: `voting-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'resident',
    status: 'ACTIVE',
    ...overrides,
  });
}

function cookieFrom(response) {
  const cookie = response.headers['set-cookie']?.find((value) =>
    value.startsWith('messmate_access='),
  );
  return cookie?.split(';', 1)[0];
}

async function login(email) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([
    User.init(),
    RefreshSession.init(),
    FoodPoll.init(),
    PollVote.init(),
    FoodFeedback.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    FoodPoll.deleteMany({}),
    PollVote.deleteMany({}),
    FoodFeedback.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('dish voting and food feedback APIs', () => {
  it('supports poll creation, single vote enforcement, vote change configuration, and result publishing', async () => {
    const admin = await createUser({
      email: 'voting-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'voting-resident@example.test',
      fullName: 'Voting Resident',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    const fixedPoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', adminCookie)
      .send({
        title: 'Sunday Special Lunch',
        description: 'Pick your preferred Sunday dish',
        mealType: 'lunch',
        options: ['Paneer Butter Masala', 'Chole Bhature', 'Veg Biryani'],
        startDate: '2020-01-01',
        endDate: '2099-12-31',
        allowVoteChange: false,
      });
    expect(fixedPoll.status).toBe(201);
    const pollId = fixedPoll.body.data.poll.id;
    const [opt1, opt2] = fixedPoll.body.data.poll.options;

    const residentListBefore = await request(app)
      .get('/api/v1/voting/polls')
      .set('Cookie', residentCookie);
    expect(residentListBefore.status).toBe(200);
    expect(residentListBefore.body.data.polls[0].totalVotes).toBeNull();
    expect(residentListBefore.body.data.polls[0].options[0].votes).toBeNull();

    const firstVote = await request(app)
      .post(`/api/v1/voting/polls/${pollId}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: opt1.optionId });
    expect(firstVote.status).toBe(200);
    expect(firstVote.body.data.poll.myVote).toBe(opt1.optionId);
    expect(firstVote.body.data.poll.totalVotes).toBeNull();

    const blockedChange = await request(app)
      .post(`/api/v1/voting/polls/${pollId}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: opt2.optionId });
    expect(blockedChange.status).toBe(409);

    // Admin can see live vote counts before results are published.
    const adminList = await request(app)
      .get('/api/v1/voting/polls')
      .set('Cookie', adminCookie);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.polls[0].totalVotes).toBe(1);
    expect(adminList.body.data.polls[0].options[0].votes).toBe(1);

    // Publish results so residents can see totals.
    const published = await request(app)
      .patch(`/api/v1/voting/polls/${pollId}/publish-results`)
      .set('Cookie', adminCookie);
    expect(published.status).toBe(200);
    expect(published.body.data.poll.resultsPublished).toBe(true);
    expect(published.body.data.poll.totalVotes).toBe(1);

    const residentListAfter = await request(app)
      .get('/api/v1/voting/polls')
      .set('Cookie', residentCookie);
    expect(residentListAfter.status).toBe(200);
    expect(residentListAfter.body.data.polls[0].totalVotes).toBe(1);
    expect(residentListAfter.body.data.polls[0].options[0].votes).toBe(1);

    // Poll with allowVoteChange: true allows changing vote.
    const flexiblePoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', adminCookie)
      .send({
        title: 'Breakfast Choice',
        mealType: 'breakfast',
        options: ['Masala Dosa', 'Aloo Paratha'],
        startDate: '2020-01-01',
        endDate: '2099-12-31',
        allowVoteChange: true,
      });
    const flexId = flexiblePoll.body.data.poll.id;
    const [flexOpt1, flexOpt2] = flexiblePoll.body.data.poll.options;

    await request(app)
      .post(`/api/v1/voting/polls/${flexId}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: flexOpt1.optionId });
    const changed = await request(app)
      .post(`/api/v1/voting/polls/${flexId}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: flexOpt2.optionId });
    expect(changed.status).toBe(200);
    expect(changed.body.data.poll.myVote).toBe(flexOpt2.optionId);
    expect(await PollVote.countDocuments({ poll: flexId })).toBe(1);
  });

  it('prevents voting after deadline or on closed polls', async () => {
    const admin = await createUser({
      email: 'voting-deadline-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'voting-deadline-resident@example.test',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    const expiredPoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', adminCookie)
      .send({
        title: 'Past Poll',
        options: ['Idli', 'Poha'],
        startDate: '2020-01-01',
        endDate: '2020-01-05',
      });
    expect(expiredPoll.status).toBe(201);

    const votePast = await request(app)
      .post(`/api/v1/voting/polls/${expiredPoll.body.data.poll.id}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: expiredPoll.body.data.poll.options[0].optionId });
    expect(votePast.status).toBe(400);

    const openPoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', adminCookie)
      .send({
        title: 'Closing Poll',
        options: ['Rajma', 'Kadhi'],
        startDate: '2020-01-01',
        endDate: '2099-12-31',
      });
    await request(app)
      .patch(`/api/v1/voting/polls/${openPoll.body.data.poll.id}`)
      .set('Cookie', adminCookie)
      .send({ status: 'CLOSED' });

    const voteClosed = await request(app)
      .post(`/api/v1/voting/polls/${openPoll.body.data.poll.id}/vote`)
      .set('Cookie', residentCookie)
      .send({ optionId: openPoll.body.data.poll.options[0].optionId });
    expect(voteClosed.status).toBe(400);
  });

  it('keeps food feedback separate from polls and calculates admin average ratings', async () => {
    const admin = await createUser({
      email: 'feedback-admin@example.test',
      role: 'admin',
    });
    const residentOne = await createUser({
      email: 'feedback-r1@example.test',
      fullName: 'Feedback One',
    });
    const residentTwo = await createUser({
      email: 'feedback-r2@example.test',
      fullName: 'Feedback Two',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const r1Cookie = cookieFrom(await login(residentOne.email));
    const r2Cookie = cookieFrom(await login(residentTwo.email));

    const first = await request(app)
      .post('/api/v1/voting/feedback')
      .set('Cookie', r1Cookie)
      .send({
        date: '2026-12-10',
        mealType: 'lunch',
        dishName: 'Dal Tadka',
        rating: 5,
        comment: 'Well cooked and fresh',
      });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/v1/voting/feedback')
      .set('Cookie', r1Cookie)
      .send({
        date: '2026-12-10',
        mealType: 'lunch',
        rating: 4,
      });
    expect(duplicate.status).toBe(409);

    await request(app)
      .post('/api/v1/voting/feedback')
      .set('Cookie', r2Cookie)
      .send({
        date: '2026-12-10',
        mealType: 'lunch',
        rating: 3,
        comment: 'Could use slightly less salt',
      });

    const r1Own = await request(app)
      .get('/api/v1/voting/feedback/me')
      .set('Cookie', r1Cookie);
    expect(r1Own.status).toBe(200);
    expect(r1Own.body.data.feedback).toHaveLength(1);

    const residentForbidden = await request(app)
      .get('/api/v1/voting/feedback')
      .set('Cookie', r1Cookie);
    expect(residentForbidden.status).toBe(403);

    const adminSummary = await request(app)
      .get('/api/v1/voting/feedback')
      .set('Cookie', adminCookie);
    expect(adminSummary.status).toBe(200);
    expect(adminSummary.body.data.feedback).toHaveLength(2);
    expect(adminSummary.body.data.summary).toMatchObject({
      totalFeedback: 2,
      averageRating: 4,
      byMealType: {
        lunch: { count: 2, averageRating: 4 },
      },
    });
  });

  it('enforces validation and role boundaries', async () => {
    const admin = await createUser({
      email: 'voting-rbac-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'voting-rbac-resident@example.test',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    const residentCreatePoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', residentCookie)
      .send({
        title: 'Unauthorized Poll',
        options: ['A', 'B'],
        startDate: '2026-12-10',
        endDate: '2026-12-15',
      });
    expect(residentCreatePoll.status).toBe(403);

    const duplicateOptionPoll = await request(app)
      .post('/api/v1/voting/polls')
      .set('Cookie', adminCookie)
      .send({
        title: 'Duplicate Option Poll',
        options: ['Dosa', 'dosa'],
        startDate: '2026-12-10',
        endDate: '2026-12-15',
      });
    expect(duplicateOptionPoll.status).toBe(400);

    const invalidRating = await request(app)
      .post('/api/v1/voting/feedback')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-10',
        mealType: 'dinner',
        rating: 6,
      });
    expect(invalidRating.status).toBe(400);
  });
});
