# MessMate API Test Report — Phases 1–12

**Run date:** 2026-12-11
**Base URL:** `http://127.0.0.1:5000/api/v1`
**Scope:** Setup/health, authentication, residents, meals, attendance, leave,
payments, expenses, complaints, guest meals, dish voting/feedback, and
notifications.

## Summary

- **Phases 1–5:** 14 live API checks passed, including admin and resident
  authentication.
- **Phases 6–10:** 21 read-only module API probes passed. The two login
  requests used to set up those probes also returned HTTP 200.
- **Phases 11–12:** 7 integration tests passed across 2 test files. Live
  module probes were blocked because resident login returned HTTP 429 after
  the admin login succeeded; no retries or rate-limit bypasses were attempted.
- **Integration suites:** 50 tests passed across 11 test files.
- Live checks performed no business-record mutations. Temporary cookie jars
  used for authentication were removed after the checks.
- Integration suites used isolated test databases. Credentials, cookies, and
  personal response data are not included.

## Phases 1–5: Setup, authentication, residents, meals, attendance

### Live API checks

| Method and path | Role | HTTP result |
|---|---|---:|
| `GET /api/v1/health` | Unauthenticated | 200 |
| `POST /api/v1/auth/login` | Admin | 200; role verified |
| `POST /api/v1/auth/login` | Resident | 200; role verified |
| `GET /api/v1/auth/me` | Admin and resident | 200 each |
| `GET /api/v1/residents` | Admin | 200 |
| `GET /api/v1/residents/me` | Resident | 200 |
| `GET /api/v1/residents/me` | Admin | 403, expected role restriction |
| `GET /api/v1/residents` | Resident | 403, expected role restriction |
| `GET /api/v1/meals` | Admin and resident | 200 each |
| `GET /api/v1/attendance` | Admin | 200 |
| `GET /api/v1/attendance/me` | Resident | 200 |
| `GET /api/v1/attendance` | Resident | 403, expected role restriction |

### Integration API coverage

Paths are relative to `/api/v1`. Dynamic identifiers are placeholders.

| Module | Method and path | Exercised statuses |
|---|---|---|
| Authentication | `POST /auth/register` | 201, 400, 409 |
| Authentication | `POST /auth/login` | 200, 400, 403 |
| Authentication | `GET /auth/me` | 200, 401 |
| Authentication | `POST /auth/refresh` | 200, 401 |
| Authentication | `POST /auth/logout` | 200 |
| Authentication | `GET /auth/registrations` | 200, 403 |
| Authentication | `PATCH /auth/registrations/{userId}/approve` | 200, 403 |
| Authentication | `PATCH /auth/residents/{userId}/status` | 200 |
| Authentication | `POST /auth/forgot-password` | 200, 503 |
| Authentication | `POST /auth/reset-password` | 200 |
| Authentication | `POST /auth/change-password` | 200 |
| Residents | `GET /residents` | 200, 403 |
| Residents | `POST /residents` | 201, 400, 403, 409 |
| Residents | `GET /residents/me` | 200, 401, 403 |
| Residents | `PATCH /residents/me` | 200, 400 |
| Residents | `PATCH /residents/{residentId}` | 200 |
| Residents | `PATCH /residents/{residentId}/status` | 200 |
| Meals | `GET /meals?dateFrom=…&dateTo=…` | 200 |
| Meals | `POST /meals` | 201, 400, 403, 409 |
| Meals | `PATCH /meals/{mealId}` | 200, 403 |
| Attendance | `GET /attendance` and filtered `GET /attendance?date=…&mealType=…` | 200, 403 |
| Attendance | `GET /attendance/me` | 200 |
| Attendance | `POST /attendance/meals/{mealId}` | 201, 400, 409 |
| Attendance | `DELETE /attendance/meals/{mealId}` | 200, 400 |
| Attendance | `PATCH /attendance/{attendanceId}` | 200 |

### Integration suites

The four suites passed **25 tests**:
[auth.integration.test.js](../tests/auth.integration.test.js),
[residents.integration.test.js](../tests/residents.integration.test.js),
[meals.integration.test.js](../tests/meals.integration.test.js), and
[attendance.integration.test.js](../tests/attendance.integration.test.js).

Run from `backend/`:

```bash
npm test -- --run --no-file-parallelism \
  tests/auth.integration.test.js \
  tests/residents.integration.test.js \
  tests/meals.integration.test.js \
  tests/attendance.integration.test.js
```

Default test databases: `messmate_test`, `messmate_resident_test`,
`messmate_meal_test`, and `messmate_attendance_test`, respectively.

## Phases 6–10: Leave, payments, expenses, complaints, guest meals

### Live API checks

Paths are relative to `/api/v1`. Each listed request was checked separately.

| Method and path | Role | HTTP result |
|---|---|---:|
| `GET /leave/me` | Resident | 200 |
| `GET /leave?status=PENDING` | Admin | 200 |
| `GET /leave` | Resident | 403, expected role restriction |
| `GET /payments/bills/me` | Resident | 200 |
| `GET /payments` | Admin | 200 |
| `GET /payments/bills` | Admin | 200 |
| `GET /payments` | Resident | 403, expected role restriction |
| `GET /expenses/categories` | Admin | 200 |
| `GET /expenses` | Admin | 200 |
| `GET /expenses/reports/monthly?periodMonth=2026-12` | Admin | 200 |
| `GET /expenses/categories` | Resident | 403, expected role restriction |
| `GET /complaints/me` | Resident | 200 |
| `GET /complaints` | Admin | 200 |
| `GET /complaints` | Resident | 403, expected role restriction |
| `GET /guest-meals/me` | Resident | 200 |
| `GET /guest-meals/config` | Admin and resident | 200 each |
| `GET /guest-meals` | Admin | 200 |
| `GET /guest-meals/daily-counts?dateFrom=2026-12-11&dateTo=2026-12-11` | Admin | 200 |
| `GET /guest-meals/reports?periodMonth=2026-12` | Admin | 200 |
| `GET /guest-meals/daily-counts` | Resident | 403, expected role restriction |

### Integration API coverage

Paths are relative to `/api/v1`. Statuses are those asserted by the suites.
Dynamic identifiers are placeholders.

| Module | Method and path | Exercised statuses |
|---|---|---|
| Leave | `POST /leave` | 201, 400, 409 |
| Leave | `GET /leave/me` | 200 |
| Leave | `PATCH /leave/{leaveId}/cancel` | 200 |
| Leave | `GET /leave?status=PENDING` | 200 |
| Leave | `PATCH /leave/{leaveId}/approve` | 200 |
| Leave | `PATCH /leave/{leaveId}/reject` | 200 |
| Leave | `GET /leave` | 403 |
| Leave / attendance integration | `POST /attendance/meals/{mealId}` during approved leave | 409 |
| Payments | `POST /payments/bills/preview` | 200, 403 |
| Payments | `POST /payments/bills` | 201 |
| Payments | `POST /payments` | 201, 400 |
| Payments | `GET /payments/bills/me` | 200 |
| Expenses | `GET /expenses/categories` | 200 |
| Expenses | `POST /expenses/categories` | 201 |
| Expenses | `GET /expenses` | 403 |
| Expenses | `GET /expenses?periodMonth=2026-12` | 200 |
| Expenses | `POST /expenses` | 201, 400 |
| Expenses | `GET /expenses/{expenseId}` | 200 |
| Expenses | `PATCH /expenses/{expenseId}` | 200 |
| Expenses | `POST /expenses/{expenseId}/payments` | 201, 400 |
| Expenses | `GET /expenses/reports/monthly?periodMonth=2026-12` | 200 |
| Expenses | `POST /expenses/{expenseId}/receipt` | 200 |
| Expenses | `GET /expenses/{expenseId}/receipt` | 200, 403, 404 |
| Expenses | `DELETE /expenses/{expenseId}/receipt` | 200 |
| Complaints | `POST /complaints` | 201, 400, 403 |
| Complaints | `GET /complaints/me` | 200 |
| Complaints | `GET /complaints?status=SUBMITTED` | 200 |
| Complaints | `GET /complaints` | 403 |
| Complaints | `GET /complaints/{complaintId}` | 404 for a complaint not visible to the requesting resident |
| Complaints | `GET /complaints/{complaintId}/images/{imageId}` | 200, 404 |
| Complaints | `PATCH /complaints/{complaintId}` | 200 |
| Complaints | `POST /complaints/{complaintId}/feedback` | 200, 400, 409 |
| Guest meals | `PUT /guest-meals/config` | 200, 403 |
| Guest meals | `POST /guest-meals` | 201, 400, 403, 409 |
| Guest meals | `GET /guest-meals/me` | 200 |
| Guest meals | `GET /guest-meals` | 403 |
| Guest meals | `PATCH /guest-meals/{guestMealId}/cancel` | 200, 404 |
| Guest meals | `PATCH /guest-meals/{guestMealId}/approve` | 200 |
| Guest meals | `PATCH /guest-meals/{guestMealId}/reject` | 200 |
| Guest meals | `GET /guest-meals/daily-counts` | 200, 403 |
| Guest meals | `GET /guest-meals/reports` | 200 |
| Guest-meal billing integration | `POST /payments/bills/preview` | 200 |
| Guest-meal billing integration | `POST /payments/bills` | 201 |

### Integration suites

The five suites passed **18 tests**:

| Test file | Result |
|---|---:|
| [leave.integration.test.js](../tests/leave.integration.test.js) | 4 passed |
| [payments.integration.test.js](../tests/payments.integration.test.js) | 4 passed |
| [expenses.integration.test.js](../tests/expenses.integration.test.js) | 4 passed |
| [complaints.integration.test.js](../tests/complaints.integration.test.js) | 3 passed |
| [guestMeals.integration.test.js](../tests/guestMeals.integration.test.js) | 3 passed |

Run from `backend/`:

```bash
npm test -- --run --no-file-parallelism \
  tests/leave.integration.test.js \
  tests/payments.integration.test.js \
  tests/expenses.integration.test.js \
  tests/complaints.integration.test.js \
  tests/guestMeals.integration.test.js
```

Default test databases: `messmate_leave_test`, `messmate_payment_test`,
`messmate_expense_test`, `messmate_complaint_test`, and
`messmate_guest_meal_test`, respectively.

## Phases 11–12: Dish voting/feedback and notifications

The integration suites exercised the following endpoints (paths relative to
`/api/v1`):

| Module | Method and path | Exercised statuses |
|---|---|---|
| Voting | `POST /voting/polls` | 201, 400, 403 |
| Voting | `GET /voting/polls` | 200 |
| Voting | `PATCH /voting/polls/{pollId}` | 200 |
| Voting | `PATCH /voting/polls/{pollId}/publish-results` | 200 |
| Voting | `POST /voting/polls/{pollId}/vote` | 200, 400, 409 |
| Voting | `POST /voting/feedback` | 201, 400, 409 |
| Voting | `GET /voting/feedback/me` | 200 |
| Voting | `GET /voting/feedback` | 200, 403 |
| Notifications | `POST /notifications/announcements` | 201, 400, 403 |
| Notifications | `GET /notifications/announcements` | 200 |
| Notifications | `POST /notifications/payment-dues` | 201, 403 |
| Notifications | `GET /notifications/me` | 200, 403 |
| Notifications | `GET /notifications/me?unreadOnly=true` | 200 |
| Notifications | `PATCH /notifications/{notificationId}/read` | 200, 404 |
| Notifications | `PATCH /notifications/me/read-all` | 200 |
| Notifications | `GET /notifications` | 403 |

The notification suite also verified automatic notification behavior after
menu changes, leave approval, complaint resolution, and payment-due reminders.

The integration suites passed **7 tests**:
[voting.integration.test.js](../tests/voting.integration.test.js) (4) and
[notifications.integration.test.js](../tests/notifications.integration.test.js) (3).

Run from `backend/`:

```bash
npm test -- --run --no-file-parallelism \
  tests/voting.integration.test.js \
  tests/notifications.integration.test.js
```

Default test databases: `messmate_voting_test` and
`messmate_notification_test`, respectively.

Live module endpoint probes were not completed: the admin login returned
HTTP 200, but the resident login returned HTTP 429 from the configured login
rate limiter. The rate limit was respected; no module read probes were sent.

## Phase 13: Admin Dashboard & Reports

This phase remains unimplemented. The backend currently has no dashboard API
module or mounted dashboard routes, and no dashboard integration suite exists.
No dashboard API endpoints are claimed as tested.

## Overall integration result

All **50 integration tests across 11 test files passed** for Phases 1–12.
