# MessMate Agent Handoff

Read this file first when starting work in this repository. It summarizes the
current architecture and implementation state; it is not a replacement for the
requirements in [SRS.md](./SRS.md).

## Project at a glance

MessMate is a single-property mess/PG management application. The stack is:

- Frontend: React, Vite, JavaScript ES modules, React Router, TanStack Query,
  Zustand, Axios, and CSS theme tokens.
- Backend: Node.js, Express, JavaScript ES modules, MongoDB, and Mongoose.
- Validation and tests: Zod, Vitest, Supertest, and ESLint.
- Financial values: MongoDB `Decimal128` for persistence and `decimal.js` for
  calculations; monetary values are returned as two-decimal strings.

The project is a modular monolith. Backend business logic belongs in module
services, not route handlers or controllers. Keep module work scoped and
consistent with the existing code.

## Start here; avoid a repository-wide rediscovery

1. Read the relevant module requirements in [SRS.md](./SRS.md).
2. Read this file's module status and known follow-ups.
3. Inspect only the target module and its directly related modules before
   editing. Check `git status` first and preserve any existing local changes.
4. Add focused integration tests in `backend/tests/` for new backend behavior.
5. Run the target test, then the backend test suite and relevant frontend
   build/lint checks.

Useful architecture entry points:

- Backend wiring: [backend/src/app.js](./backend/src/app.js)
- Server and database lifecycle: [backend/src/server.js](./backend/src/server.js),
  [backend/src/config/database.js](./backend/src/config/database.js)
- API schemas: [backend/src/config/swagger.js](./backend/src/config/swagger.js)
- Frontend routes and role guards: [frontend/src/App.jsx](./frontend/src/App.jsx)
- Frontend shared API client and feature API calls:
  [frontend/src/features/auth/api.js](./frontend/src/features/auth/api.js)
- Existing model relationship notes:
  [backend/docs/database-relationships.md](./backend/docs/database-relationships.md)
- Local setup and environment guidance: [README.md](./README.md)

## Current module status

The latest committed work is **Phase 7: Resident Payment Management**
(`825473d feat(payments): complete resident payment management module`). Phase 8
Expense Management and Phase 9 Maintenance & Complaints are implemented in the
current worktree; Phases 1–9 are implemented:

| SRS phase | Module | Current implementation |
|---|---|---|
| 1 | Project setup and architecture | Express/Vite app skeleton, configuration, shared middleware |
| 2 | Authentication & Authorization | Cookie-based JWT sessions, registration approval, password flows, role guards |
| 3 | Resident Management | Admin CRUD/search/status; resident self-profile |
| 4 | Meal Management | Admin schedule CRUD and publishing; resident published menu |
| 5 | Meal Attendance | Resident mark/cancel, cutoff enforcement, admin review/corrections |
| 6 | Leave Management | Resident requests/cancellation; admin approval/rejection; attendance integration |
| 7 | Resident Payment Management | Bill preview/generation, payment recording and allocation, resident bill view |
| 8 | Expense Management | Admin expense records, custom categories, partial payments, monthly reports, private receipts |
| 9 | Maintenance & Complaints | Resident complaints, private images, admin priority/status/assignment, history, resolution feedback |
| 10 | Guest Meal Management | Resident requests/cancellation, admin tariff config, approval/rejection, daily counts, monthly reports, billing integration |
| 11 | Dish Voting & Feedback | Admin dish polls, vote-change config, result publishing; resident voting; separate 1–5 star food feedback and admin rating summaries |
| 12 | Notifications | In-app announcements, payment-due reminders, automatic menu/leave/complaint/billing notifications, resident unread filtering and read tracking |

**Next planned module: Phase 13 — Admin Dashboard & Reports.** Continue in the
roadmap order in Section 16 of [SRS.md](./SRS.md), then proceed to final
integration and testing (14).

Current feature UI routes:

- Admin: `/admin/residents`, `/admin/meals`, `/admin/attendance`, `/admin/leave`,
  `/admin/payments`, `/admin/expenses`, `/admin/complaints`, `/admin/guest-meals`,
  `/admin/voting`, `/admin/notifications`
- Resident: `/profile`, `/meals`, `/attendance`, `/leave`, `/payments`,
  `/complaints`, `/guest-meals`, `/voting`, `/notifications`
- Both roles use `/app` for the landing dashboard; role checks are applied by
  `ProtectedRoute` in `frontend/src/App.jsx`.

Backend API prefixes, all under `/api/v1`:

- `/auth`, `/residents`, `/meals`, `/attendance`, `/leave`, `/payments`,
  `/expenses`, `/complaints`, `/guest-meals`, `/voting`, `/notifications`
- Health check: `GET /api/v1/health`
- Swagger UI: `/api/v1/docs`

Each backend business module generally uses `model.js`, `validation.js`,
`service.js`, `controller.js`, and `routes.js`. Mount new module routes in
`backend/src/app.js` and keep OpenAPI entries in `backend/src/config/swagger.js`.
Use `authenticate`, `authorize`, `validateRequest`, and `validateQuery` as
appropriate. Errors should use `AppError` and flow through the shared error
handler.

Frontend features live under `frontend/src/features/<module>/`. Pages are
route-protected and commonly use TanStack Query for reads/mutations, the shared
Axios API in `features/auth/api.js`, and shared styles/theme tokens. Follow the
existing mobile-first styles in `frontend/src/features/auth/auth.css` and
`frontend/src/index.css`.

## Important existing behavior and boundaries

- The initial scope is one property; do not introduce multi-tenancy.
- Resident registration starts as `PENDING_APPROVAL`; inactive and pending
  accounts must not access protected features.
- User records, including resident profiles, are in the `users` collection.
  Deactivate residents instead of deleting records or their history.
- Access and refresh credentials use HttpOnly cookies. Role checks must be
  enforced on the API, not just hidden in the UI.
- Approved leave prevents residents from marking meal attendance. Approval
  updates existing attendance records in that leave period with an audit entry.
- Payment recording is an administrative record-keeping feature, not a wallet
  or payment gateway.
- Existing environment templates are `backend/.env.example` and
  `frontend/.env.example`. Never commit `.env` files or secrets.
- Local development expects MongoDB at `mongodb://127.0.0.1:27017` by default.
  See README for setup and test database overrides.

## Payment module: implemented scope and follow-ups

The payment API and UI currently support:

- Monthly bill preview and confirmation for active residents.
- Room rent from resident profiles, attendance-rate or fixed mess charges,
  additional charges, discounts, due dates, and bill status.
- Cash, UPI, and bank transfer payment records.
- Oldest-due-first or manual allocation across bills; partial payments.
- Resident bill history and admin payment history.

Do not assume the full payment SRS is finished. Before extending the financial
flows, account for these known gaps:

1. Billing settings are supplied when bills are previewed/generated; there is
   not yet a persisted effective-dated billing configuration.
2. Approved guest meal charges from Phase 10 are now aggregated into
   `guestMealCharges` during bill preview and generation.
3. Payment receipts/PDFs and resident payment history/downloads are not yet
   implemented.
4. Bill generation and payment allocation currently perform multiple database
   writes without a MongoDB session/transaction. The README notes that financial
   transactions require a MongoDB replica set. Add and test transaction safety
   before treating financial writes as production-safe.
5. Review the current behavior against the payment SRS before adding features;
   in particular ensure allocation failures cannot leave partial writes.

## Expense module: implemented scope and follow-ups

The admin expense API and UI support built-in/custom categories, creating and
editing expenses, separate partial/full payment records, incurred/paid/monthly
outstanding reports, audit history, and private PDF/JPEG/PNG receipt upload and
download. Receipt files default to `backend/storage/private/expenses` (or
`EXPENSE_UPLOAD_DIR`) and are served only through authenticated admin routes.

Expense-payment overpayment checks are correct for sequential requests, but the
separate payment records and balance check are not transaction-safe under
concurrent writes. Treat expense and resident financial writes as requiring
transaction/replica-set work before production use.

## Maintenance & complaints module

Residents can submit categorized complaints with descriptions and up to five
private JPEG/PNG/WebP images, view their own complaint status/history, and
provide one text feedback after resolution. Admins can filter all complaints,
set priorities, update lifecycle status, assign a staff name, add resolution
notes, and view history. Staff assignment is intentionally free text because
the current account model has no maintenance-staff role.

Images default to `backend/storage/private/complaints` (or
`COMPLAINT_UPLOAD_DIR`) and are accessible only to the complaint owner and
admins through the authenticated API. Production deployments should configure
a persistent private storage location.

## Validation commands

Run commands from the package directory:

```bash
cd backend
npm test
npm run lint
```

```bash
cd frontend
npm run build
npm run lint
```

Backend integration tests use a local MongoDB test database and can be run by
module, for example:

```bash
cd backend
npm test -- --run tests/payments.integration.test.js
npm test -- --run tests/expenses.integration.test.js
npm test -- --run tests/complaints.integration.test.js
```

At Phase 7 completion, the full backend suite passed **34 tests**; backend and
frontend lint passed, and the frontend production build passed. Re-run checks
after changes rather than relying on this historical result. A backend
standalone runtime-validation plan is at
`backend/.tsupgrader/runtime-validation/eval-plan.json`.

At Phase 9 completion, the full backend suite passed **41 tests**; backend and
frontend lint passed, and the frontend production build passed.

At Phase 10 completion, the full backend suite passed **44 tests**; backend and
frontend lint passed, and the frontend production build passed.

At Phase 11 completion, the full backend suite passed **48 tests**; backend and
frontend lint passed, and the frontend production build passed.

At Phase 12 completion, the full backend suite passed **51 tests**; backend and
frontend lint passed, and the frontend production build passed.
