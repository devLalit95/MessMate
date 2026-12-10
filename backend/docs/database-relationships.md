# Database relationships

## `users`

Stores administrator and resident account identities, credentials, role, and
account status. Resident-specific details are embedded in `residentProfile` so
account and profile updates remain single-document writes. Resident records are
deactivated rather than deleted, preserving their identity for future financial,
attendance, and leave history.

`residentProfile` contains address, emergency contact, room number, joining and
leaving dates, and monthly rent. Rent is stored as BSON `Decimal128`; API
responses serialize it as a decimal string with two fractional digits.

Indexes:

- Unique `email`.
- `{ role, status, createdAt }` for resident listing and filtering.
- `residentProfile.roomNumber` for room filtering.

## `refreshsessions`

Stores one record per refresh-token session. `user` references `users._id`;
`tokenHash` stores a SHA-256 digest rather than a bearer token. `expiresAt` has a
TTL index. Logout, password changes, password resets, and account deactivation
revoke applicable sessions.

Relationship: one user has zero or more refresh sessions.

## Expense management

`expensecategories` stores built-in and admin-created categories. Each expense
references one category and records the incurred amount and audit history.
`expensepayments` stores full or partial payments separately, with each record
referencing one expense and one recording admin. Payment status, paid amount,
and remaining balance are derived from those payment records rather than
counting payments as new expenses.

Receipt metadata is stored on the expense. Receipt files are stored under the
private `EXPENSE_UPLOAD_DIR` (default `backend/storage/private/expenses`) and
downloaded only through the authenticated admin API.

Relationships: one category has zero or more expenses; one expense has zero or
more expense payments and at most one current receipt.

## Maintenance complaints

Each complaint references its resident in `users`. Complaint images are stored
as private files under `COMPLAINT_UPLOAD_DIR`; only the complaint owner and
admins can retrieve them through the authenticated API. Status, priority,
assignment, resolution notes, timestamps, and status history are stored with
the complaint. Post-resolution feedback is stored on the complaint and can be
submitted once by its resident.

## Guest meal management

`guestmealconfigs` stores historical and current per-meal-type guest meal rates
(`breakfastRate`, `lunchRate`, `dinnerRate` as BSON `Decimal128`) updated by an
admin (`updatedBy` -> `users._id`). The latest record by `createdAt` is the
active tariff.

`guestmeals` stores resident guest meal requests separate from regular resident
attendance (`attendances`), with `resident` referencing `users._id` and
`reviewedBy` referencing the reviewing admin in `users._id`. A partial unique
index prevents duplicate `PENDING` or `APPROVED` requests for the same
`{ resident, date, mealType }`. Approving a request snapshots `unitRate` and
`totalCharge` (`Decimal128`) onto the request so subsequent tariff updates do
not mutate historical charges. Monthly resident billing aggregates `APPROVED`
guest meal `totalCharge` values within the billing period into
`bills.guestMealCharges`.

## Dish voting and food feedback

`foodpolls` stores dish voting polls created by admins (`createdBy` ->
`users._id`), containing dish options (`optionId`, `label`), `startDate` /
`endDate`, `allowVoteChange`, `status` (`ACTIVE` or `CLOSED`), and
`resultsPublished`.

`pollvotes` stores individual resident votes referencing `foodpolls._id` and
`users._id`. A unique compound index `{ poll, resident }` guarantees one vote per
resident per poll; vote changes update the existing `PollVote` record only when
`allowVoteChange` is enabled and the poll is still open.

`foodfeedbacks` is kept strictly separate from poll voting and stores resident
star ratings (`1`–`5`) and written comments per meal date and `mealType`, with a
unique compound index `{ resident, date, mealType }`.

## Notifications and announcements

`announcements` stores property-wide announcements (`GENERAL`, `MENU_CHANGE`,
`PAYMENT_DUE`, `MAINTENANCE`) published by admins (`publishedBy` -> `users._id`)
so both current and newly onboarded residents can view previous announcements.

`notifications` stores per-resident in-app notifications (`recipient` ->
`users._id`) with `type` (`ANNOUNCEMENT`, `MENU_CHANGE`, `PAYMENT_DUE`,
`LEAVE_UPDATE`, `COMPLAINT_UPDATE`, `GUEST_MEAL_UPDATE`), read state (`isRead`,
`readAt`), optional `announcement` -> `announcements._id`, and optional
`referenceId` / `referenceModel` linking to the triggering domain record.
