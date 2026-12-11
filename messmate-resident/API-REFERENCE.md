# MessMate resident API proposal

Base: `/api/v1`. Routes are proposed, not verified against an existing Express repository. All protected routes derive resident identity from the authenticated session. Use ownership checks, active-account approval, CSRF protection for cookie-authenticated writes, server-side cutoff and eligibility validation. Money returned as decimal strings. No resident payment creation, wallet or expense APIs.

## Good morning, Aarav (`home.html`)
- `GET /api/v1/dashboard/resident`
- `GET /api/v1/meals/today`
- `GET /api/v1/attendance/me?date=2026-12-11`
- `PUT /api/v1/attendance/meals/:mealId`
- `DELETE /api/v1/attendance/meals/:mealId`

## Your dashboard (`dashboard.html`)
- `GET /api/v1/dashboard/resident?month=2026-12`

## Meals & menu (`meals.html`)
- `GET /api/v1/meals/today`
- `GET /api/v1/meals?from=&to=`
- `GET /api/v1/attendance/me?date=`
- `PUT /api/v1/attendance/meals/:mealId`
- `DELETE /api/v1/attendance/meals/:mealId`

## Attendance history (`attendance.html`)
- `GET /api/v1/attendance/me?from=&to=`
- `GET /api/v1/attendance/me/summary?month=`

## Leave requests (`leave.html`)
- `GET /api/v1/leave/me`
- `POST /api/v1/leave`
- `PATCH /api/v1/leave/:id/cancel`

## My bills (`bills.html`)
- `GET /api/v1/payments/bills/me`
- `GET /api/v1/payments/bills/:id`

## Bill details (`bill-detail.html`)
- `GET /api/v1/payments/bills/:id`
- `GET /api/v1/payments/bills/:id/allocations`

## Payment history (`payments.html`)
- `GET /api/v1/payments/me`
- `GET /api/v1/payments/:id`
- `GET /api/v1/payments/:id/receipt`

## Payment receipt (`receipt.html`)
- `GET /api/v1/payments/:id/receipt`

## Payment receipt (`receipt-upi.html`)
- `GET /api/v1/payments/:id/receipt`

## Dish voting (`voting.html`)
- `GET /api/v1/voting/polls`
- `GET /api/v1/voting/polls/:id`
- `POST /api/v1/voting/polls/:id/votes`
- `PATCH /api/v1/voting/polls/:id/votes/me`
- `GET /api/v1/voting/polls/:id/results`

## Food feedback (`feedback.html`)
- `GET /api/v1/feedback/me`
- `POST /api/v1/feedback`
- `GET /api/v1/meals?from=&to=`

## Maintenance (`complaints.html`)
- `GET /api/v1/complaints/me`
- `POST /api/v1/complaints`
- `GET /api/v1/complaints/:id`

## Leaking water tap (`complaint-detail.html`)
- `GET /api/v1/complaints/:id`
- `POST /api/v1/complaints/:id/feedback`

## Internet connection (`complaint-resolved.html`)
- `GET /api/v1/complaints/:id`
- `POST /api/v1/complaints/:id/feedback`

## Guest meals (`guests.html`)
- `GET /api/v1/guest-meals/me`
- `POST /api/v1/guest-meals`
- `GET /api/v1/guest-meals/rates`

## Notifications (`notifications.html`)
- `GET /api/v1/notifications/me?unread=`
- `GET /api/v1/notifications/me/unread-count`
- `PATCH /api/v1/notifications/:id/read`
- `PATCH /api/v1/notifications/me/read-all`

## Announcements (`announcements.html`)
- `GET /api/v1/announcements`

## My profile (`profile.html`)
- `GET /api/v1/residents/me`
- `PATCH /api/v1/residents/me`

## Settings (`settings.html`)
- `POST /api/v1/auth/change-password`
- `POST /api/v1/auth/logout`

## More (`more.html`)

## Welcome back (`login.html`)
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/auth/me`

## Request resident access (`register.html`)
- `POST /api/v1/auth/register`

## Forgot password (`forgot-password.html`)
- `POST /api/v1/auth/forgot-password`

## Reset password (`reset-password.html`)
- `POST /api/v1/auth/reset-password`

## Approval pending (`pending.html`)
- `GET /api/v1/auth/me`

## Integration notes
Use success/data/meta and error/errors envelopes from the master prompt. Use pagination for histories, ISO dates, Asia/Kolkata cutoff calculations on the server, and 401/403/404/409/422 handling. Attendance PUT is idempotent; DELETE cancels only before cutoff. Payment receipts are authorized PDF downloads. Complaint image uploads use multipart/form-data. Vote changes are conditional on poll configuration. Guest rates and billing adjustments are server-defined. Password reset uses a one-time token.
