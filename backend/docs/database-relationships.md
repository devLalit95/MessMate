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
