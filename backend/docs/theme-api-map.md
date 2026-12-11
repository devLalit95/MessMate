# Preview component API map

The HTML preview is a visual reference; its sample names, amounts and buttons are not application data. API paths below use `/api/v1` and require authentication. Admin and resident authorization remains enforced by the server.

| Preview feature | Existing API and data | Status |
| --- | --- | --- |
| Session, profile, role and logout | `/auth/me`, `/auth/login`, `/auth/logout`, `/residents/me` | Available |
| Admin cards, monthly chart and category totals | `GET /dashboard?periodMonth=YYYY-MM&date=YYYY-MM-DD` | Available; monthly flows and current all-period balances are separate |
| Reports and PDF/Excel exports | `GET /dashboard/reports/:reportType?dateFrom=...&dateTo=...&format=json\|pdf\|xlsx` | Available; reports above 1,000 rows are rejected, not truncated |
| Resident directory and profile | `/residents`, `/residents/me` | Available; search, pagination and status updates |
| Menus and meal ticket | `GET /meals`, admin `POST /meals` and `PATCH /meals/:mealId` | Available; meal response includes `attendanceCutoff` using the currently enforced UTC rule |
| Attendance toggle and history | `GET /attendance/me`, `POST /attendance/meals/:mealId`, `DELETE /attendance/meals/:mealId` | Available; server enforces cutoff and leave |
| Leave requests | `/leave/me`, `/leave`, `/leave/:id/approve`, `/leave/:id/reject` | Available |
| Resident bills and paid progress | `GET /payments/bills/me` and `GET /payments/bills` | Available; `percentPaid` is calculated on the server |
| Resident payment history and receipt | `GET /payments/me`, `GET /payments/:paymentId/receipt` | Available in current worktree; receipt restricted to owner and admin |
| Admin payment entry and allocation | `POST /payments`, `GET /payments` | Available; financial writes are not transaction-safe on the current standalone MongoDB |
| Expenses, payment history and receipts | `/expenses`, `/expenses/:id/payments`, `/expenses/:id/receipt`, `/expenses/reports/monthly` | Available; expense responses include `percentPaid`; concurrent writes are not transaction-safe |
| Guest meals, rates and daily counts | `/guest-meals`, `/guest-meals/me`, `/guest-meals/config`, `/guest-meals/daily-counts`, `/guest-meals/reports` | Available |
| Complaints and private images | `/complaints`, `/complaints/me`, `/complaints/:id`, `/complaints/:id/images/:imageId` | Available with owner/admin checks |
| Polls and food feedback | `/voting/polls`, `/voting/polls/:id/vote`, `/voting/feedback` | Available |
| Announcements and resident notifications | `/notifications/announcements`, `/notifications/me`, `/notifications/me/read-all` | Available for resident inbox; admin notifications are listable separately |

## Missing or incomplete behavior

- Payment reversal/adjustment: no API exists. The preview's reversal row is an illustration, not a supported financial operation. Implement only with auditable records and transaction safety.
- Billing configuration: fixed and attendance billing inputs exist during preview/generation, but persisted effective-dated configuration is not implemented.
- The preview's admin-wide search, settings, audit-log page and admin personal unread bell are not implemented as shown. Existing resident search and admin notification listing are separate APIs; do not present these mock controls as functional.
- The attendance cutoff is currently meal start interpreted as UTC, not a configurable property-local cutoff. A timezone/configuration policy is needed before changing enforcement or treating it as local time.
- Bill generation, resident payment allocation and expense payments need transaction/replica-set work before production use. The user's current standalone MongoDB must not be reconfigured implicitly.
- Report exports have a 1,000-record limit. Some reports lack resident identifiers; complete exports and richer filtering remain follow-up work.
