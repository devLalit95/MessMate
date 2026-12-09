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

The current local MongoDB connection is standalone for foundational development.
MongoDB transactions used by financial workflows require a replica set; configure
the local MongoDB service as a replica set before implementing those workflows.
Global frontend theme tokens live in `frontend/src/index.css`; use those tokens
instead of introducing component-specific theme colors.
Frontend layouts must be mobile-first: implement the narrow-screen layout as
the default, then add `min-width` breakpoints for larger screens.
