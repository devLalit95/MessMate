import { rm } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';
process.env.COMPLAINT_UPLOAD_DIR = `/tmp/messmate-complaint-tests-${process.pid}`;

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Complaint },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/complaints/model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_COMPLAINT_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_complaint_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Complaint User',
    email: `complaint-${Date.now()}-${Math.random()}@example.test`,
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
  await Promise.all([User.init(), RefreshSession.init(), Complaint.init()]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Complaint.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await rm(process.env.COMPLAINT_UPLOAD_DIR, { recursive: true, force: true });
});

describe('maintenance complaint APIs', () => {
  it('lets residents submit complaints with images and only view their own complaints', async () => {
    const resident = await createUser({ email: 'complaint-resident@example.test' });
    const residentCookie = cookieFrom(await login(resident.email));
    const imageBytes = Buffer.from('fake jpeg image');

    const submitted = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', residentCookie)
      .field('category', 'PLUMBING')
      .field('description', 'The bathroom tap has been leaking since yesterday.')
      .attach('images', imageBytes, {
        filename: 'tap.jpg',
        contentType: 'image/jpeg',
      });

    expect(submitted.status).toBe(201);
    expect(submitted.body.data.complaint).toMatchObject({
      category: 'PLUMBING',
      description: 'The bathroom tap has been leaking since yesterday.',
      status: 'SUBMITTED',
      priority: 'MEDIUM',
      images: [expect.objectContaining({ originalName: 'tap.jpg', mimeType: 'image/jpeg' })],
    });

    const ownComplaints = await request(app)
      .get('/api/v1/complaints/me')
      .set('Cookie', residentCookie);
    expect(ownComplaints.status).toBe(200);
    expect(ownComplaints.body.data.complaints).toHaveLength(1);

    const otherResident = await createUser({ email: 'other-complaint-resident@example.test' });
    const otherCookie = cookieFrom(await login(otherResident.email));
    const imageId = submitted.body.data.complaint.images[0].id;
    const downloadedImage = await request(app)
      .get(`/api/v1/complaints/${submitted.body.data.complaint.id}/images/${imageId}`)
      .set('Cookie', residentCookie);
    expect(downloadedImage.status).toBe(200);
    expect(downloadedImage.body).toEqual(imageBytes);

    const hiddenImage = await request(app)
      .get(`/api/v1/complaints/${submitted.body.data.complaint.id}/images/${imageId}`)
      .set('Cookie', otherCookie);
    expect(hiddenImage.status).toBe(404);
    const hiddenComplaint = await request(app)
      .get(`/api/v1/complaints/${submitted.body.data.complaint.id}`)
      .set('Cookie', otherCookie);
    expect(hiddenComplaint.status).toBe(404);
    const admin = await createUser({
      email: 'complaint-image-admin@example.test',
      role: 'admin',
    });
    const adminCookie = cookieFrom(await login(admin.email));
    const adminImage = await request(app)
      .get(`/api/v1/complaints/${submitted.body.data.complaint.id}/images/${imageId}`)
      .set('Cookie', adminCookie);
    expect(adminImage.status).toBe(200);
  });

  it('lets admins manage lifecycle, priority, assignee, and resolution history', async () => {
    const resident = await createUser({ email: 'complaint-lifecycle-resident@example.test' });
    const residentCookie = cookieFrom(await login(resident.email));
    const submitted = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', residentCookie)
      .send({
        category: 'ELECTRICAL',
        description: 'Hallway light has stopped working.',
      });
    expect(submitted.status).toBe(201);

    const admin = await createUser({
      email: 'complaint-admin@example.test',
      role: 'admin',
    });
    const adminCookie = cookieFrom(await login(admin.email));
    const complaintId = submitted.body.data.complaint.id;
    const prematureFeedback = await request(app)
      .post(`/api/v1/complaints/${complaintId}/feedback`)
      .set('Cookie', residentCookie)
      .send({ comment: 'This complaint is not resolved yet.' });
    expect(prematureFeedback.status).toBe(400);

    const adminList = await request(app)
      .get('/api/v1/complaints?status=SUBMITTED')
      .set('Cookie', adminCookie);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.complaints).toHaveLength(1);

    const inProgress = await request(app)
      .patch(`/api/v1/complaints/${complaintId}`)
      .set('Cookie', adminCookie)
      .send({
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        assignedStaff: 'Ravi Kumar',
        resolutionNotes: 'Electrician assigned to inspect the wiring.',
      });
    expect(inProgress.status).toBe(200);
    expect(inProgress.body.data.complaint).toMatchObject({
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      assignedStaff: 'Ravi Kumar',
      statusHistory: expect.arrayContaining([
        expect.objectContaining({ fromStatus: 'SUBMITTED', toStatus: 'IN_PROGRESS' }),
      ]),
    });

    const resolved = await request(app)
      .patch(`/api/v1/complaints/${complaintId}`)
      .set('Cookie', adminCookie)
      .send({
        status: 'RESOLVED',
        resolutionNotes: 'The light fixture was replaced and tested.',
      });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.complaint.resolvedAt).toBeTruthy();

    const feedback = await request(app)
      .post(`/api/v1/complaints/${complaintId}/feedback`)
      .set('Cookie', residentCookie)
      .send({ comment: 'The repair was completed quickly and works well.' });
    expect(feedback.status).toBe(200);
    expect(feedback.body.data.complaint.feedback.comment).toBe(
      'The repair was completed quickly and works well.',
    );

    const closed = await request(app)
      .patch(`/api/v1/complaints/${complaintId}`)
      .set('Cookie', adminCookie)
      .send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.complaint.resolvedAt).toBeTruthy();
    expect(closed.body.data.complaint.closedAt).toBeTruthy();

    const duplicateFeedback = await request(app)
      .post(`/api/v1/complaints/${complaintId}/feedback`)
      .set('Cookie', residentCookie)
      .send({ comment: 'Trying to submit feedback again.' });
    expect(duplicateFeedback.status).toBe(409);
  });

  it('restricts admin operations and rejects invalid complaint data or image types', async () => {
    const resident = await createUser({ email: 'complaint-validation-resident@example.test' });
    const residentCookie = cookieFrom(await login(resident.email));
    const invalidCategory = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', residentCookie)
      .send({ category: 'ROOFING', description: 'There is a leak in the roof.' });
    expect(invalidCategory.status).toBe(400);

    const invalidImage = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', residentCookie)
      .field('category', 'OTHER')
      .field('description', 'Please inspect this unusual repair request.')
      .attach('images', Buffer.from('not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(invalidImage.status).toBe(400);

    const residentAdminList = await request(app)
      .get('/api/v1/complaints')
      .set('Cookie', residentCookie);
    expect(residentAdminList.status).toBe(403);

    const admin = await createUser({
      email: 'complaint-validation-admin@example.test',
      role: 'admin',
    });
    const adminCookie = cookieFrom(await login(admin.email));
    const residentSubmit = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', adminCookie)
      .send({
        category: 'OTHER',
        description: 'This admin should not submit resident complaints.',
      });
    expect(residentSubmit.status).toBe(403);
  });
});
