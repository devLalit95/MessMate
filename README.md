# MessMate

Smart Mess & PG Management System built with React, Vite, Node.js, Express, and MongoDB.

## Local development

Docker is not part of the current development workflow. Run the Express backend
and MongoDB locally; Docker setup is retained for later use.

1. Install and start MongoDB on your machine, then verify it is available at
   `mongodb://127.0.0.1:27017`.
2. Copy the environment templates:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
3. Install dependencies and start the backend in a terminal:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. Install dependencies and start the frontend in another terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

API health: `http://localhost:5000/api/v1/health`

API documentation: `http://localhost:5000/api/v1/docs`

## Authentication setup

Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `backend/.env` to distinct,
random values of at least 32 characters. To create the initial administrator,
provide `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (12–72 characters)
in the process environment and run `npm run create-admin` from `backend/`.
Bootstrap is refused once an admin account exists.

Resident registrations begin in `PENDING_APPROVAL` and cannot log in until an
admin approves them. Authentication uses short-lived access and rotating
HttpOnly refresh cookies. The development/test password-reset flow returns a
one-time reset token in the response as a temporary dummy delivery mechanism;
production returns an explicit unavailable error until real email delivery is
configured. Do not enable development mode in production.

Authentication endpoints are under `/api/v1/auth`: register, login, refresh,
logout, current profile, password reset, and admin registration approval.
Backend integration tests use a separate `messmate_test` database on the local
MongoDB instance; set `MONGODB_TEST_URI` to override it.

## Resident management

Administrators can create residents, search/filter/paginate the directory, edit
resident details, and activate or deactivate accounts under `/api/v1/residents`.
Admin-created residents sign in using the temporary password supplied at
creation, then must change it before using resident features. Residents can read
their own profile and edit only their contact phone, address, and emergency
contact. Rent, room allocation, account status, and identity fields remain
admin-controlled.

Resident information is stored as an embedded profile on the `users` collection;
see [database relationships](./backend/docs/database-relationships.md).

The current local MongoDB connection is standalone for foundational development.
MongoDB transactions used by financial workflows require a replica set; configure
the local MongoDB service as a replica set before implementing those workflows.
Global frontend theme tokens live in `frontend/src/index.css`; use those tokens
instead of introducing component-specific theme colors.
Frontend layouts must be mobile-first: implement the narrow-screen layout as
the default, then add `min-width` breakpoints for larger screens.
