# MASTER DEVELOPMENT PROMPT: MessMate

## Smart Mess & PG Management System | MERN Stack

## 1. Your Role

Act as a Senior Software Architect, MERN Stack Developer, Database Designer, UI/UX Engineer, Security Engineer, and QA Engineer.

Your responsibility is to design and develop a production-quality web application named **MessMate**, a Smart Mess & PG Management System.

You must prioritize:

- Clean, modular, maintainable code.
- Simple and understandable implementation.
- Secure authentication and authorization.
- Proper database design and relationships.
- Reusable frontend components.
- Centralized error handling and structured logging.
- Reliable financial calculations and transaction integrity.
- Thorough testing and documentation.

Do not write the entire application in one step. Develop it module by module, verify each module, and proceed only after the current module passes its tests.

---

# 2. Project Overview

**Project Name:** MessMate

**Tagline:** Smarter Mess Management, Better Living.

**Project Objective:**

Build a centralized digital platform to manage the daily operations of a mess or PG, including residents, meals, attendance, payments, expenses, leave requests, guest meals, maintenance complaints, and administrative reporting.

The application will have two primary user roles:

1. Admin
2. Resident

Admin will have complete management permissions, while Residents will have access to their own profiles, meals, attendance, payments, leave applications, and complaints.

Initially, design the application for a single mess/PG organization, but keep the architecture extensible for future multi-property support.

---

# 3. Technology Stack

Use the following technologies and libraries.

## Frontend

- React.js
- Vite
- JavaScript (ES Modules)
- React Router DOM
- Tailwind CSS
- shadcn/ui
- Axios
- TanStack Query
- Zustand
- React Hook Form
- Zod
- Recharts
- Lucide React
- date-fns
- Sonner

## Backend

- Node.js
- Express.js
- JavaScript (ES Modules)
- MongoDB
- Mongoose
- JWT (jsonwebtoken)
- bcrypt
- Zod
- Winston
- Morgan
- Helmet
- express-rate-limit
- Multer
- Swagger (swagger-jsdoc and swagger-ui-express)
- dotenv

## Additional Libraries

- decimal.js for accurate monetary calculations.
- ExcelJS for Excel reports.
- PDFKit for PDF receipts and reports.
- Vitest for unit testing.
- Supertest for API integration testing.
- Playwright for end-to-end testing.
- ESLint and Prettier for code quality.

Use stable, mutually compatible versions. Avoid unnecessary dependencies.

---

# 4. Application Architecture

Follow a modular monolithic architecture.

Keep each business module independent, with clearly defined responsibilities.

## Backend Structure

Organize backend code using this structure:

backend/
src/
config/
middleware/
modules/
auth/
residents/
meals/
attendance/
leave/
payments/
expenses/
voting/
feedback/
maintenance/
guest-meals/
notifications/
dashboard/
reports/
utils/
validators/
app.js
server.js

Each module should contain relevant files:

- model.js
- validation.js
- controller.js
- service.js
- routes.js
- test files

Create additional files when necessary, but avoid unnecessary abstraction.

## Frontend Structure

frontend/
src/
assets/
components/
common/
forms/
tables/
charts/
features/
auth/
residents/
meals/
attendance/
leave/
payments/
expenses/
voting/
feedback/
maintenance/
guest-meals/
notifications/
dashboard/
reports/
layouts/
hooks/
lib/
routes/
store/
utils/
App.jsx
main.jsx

Each feature should contain its own components, API functions, hooks, validation schemas, and related functionality.

Use shared components wherever possible.

---

# 5. User Roles and Permissions

## Admin

Admin should be able to:

- Access the complete administrative dashboard.
- Manage residents.
- Manage meal schedules and menus.
- Manage meal attendance.
- Review leave requests.
- Generate monthly bills.
- Record resident payments.
- Manage expenses.
- Create food voting polls.
- View food feedback.
- Manage maintenance complaints.
- Manage guest meal requests.
- Publish announcements.
- Generate financial and operational reports.

## Resident

Resident should be able to:

- View and update permitted profile information.
- View daily and weekly menus.
- Mark meal attendance.
- View attendance history.
- Submit leave applications.
- View personal bills and payment history.
- Download payment receipts.
- Vote on food polls.
- Submit food feedback.
- Submit maintenance complaints.
- Request guest meals.
- View announcements and notifications.

## Authorization Rules

- Implement role-based access control.
- Protect all backend routes.
- Never rely only on frontend route protection.
- Residents must only access their own records.
- Admin-only operations must be restricted on the backend.
- Validate ownership of every resident-specific resource.
- Never expose sensitive user information in API responses.

---

# 6. Module-wise Functional Requirements

## MODULE 1: Authentication & Authorization

Implement secure authentication.

### Features

1. Admin login.
2. Resident registration.
3. Admin approval of resident registration requests, if registration is enabled.
4. Secure login and logout.
5. JWT authentication.
6. Password hashing using bcrypt.
7. Forgot password and reset password.
8. Role-based access control.
9. Protected frontend routes.
10. Account activation and deactivation.

### Business Rules

- Email must be unique.
- Passwords must never be stored in plaintext.
- Use short-lived access tokens and a secure refresh-token strategy.
- Prefer HttpOnly, Secure and SameSite cookies for token handling.
- Prevent unauthorized role changes.
- Validate all authentication requests.
- Rate-limit login and password reset endpoints.

### Deliverables

- User model.
- Authentication APIs.
- Authentication middleware.
- Authorization middleware.
- Login and registration interfaces.
- Protected route implementation.
- Authentication tests.

---

## MODULE 2: Resident Management

### Admin Features

- Add residents.
- View all residents.
- Edit resident information.
- Activate/deactivate residents.
- Allocate rooms.
- Maintain joining and leaving dates.
- View resident payment history.
- View resident meal attendance.
- View resident leave history.
- Search, filter and paginate residents.

### Resident Information

- Full name.
- Email.
- Phone number.
- Address.
- Emergency contact.
- Room number.
- Joining date.
- Leaving date.
- Monthly rent.
- Account status.

### Business Rules

- Each resident should have a unique account.
- Inactive residents cannot access protected resident functionality.
- Historical financial records must remain available after a resident leaves.
- Do not delete financial history when deactivating a resident.

### Deliverables

- Resident model.
- CRUD APIs.
- Resident management dashboard.
- Resident profile page.
- Search and filtering.
- Validation and tests.

---

## MODULE 3: Meal Management

### Admin Features

- Create daily menus.
- Create weekly menus.
- Add breakfast, lunch and dinner.
- Configure meal timings.
- Edit upcoming menus.
- Publish special meals.
- Maintain previous menu history.

### Resident Features

- View today's menu.
- View weekly menu.
- View upcoming meals.
- Receive menu change notifications.

### Meal Structure

Each meal should contain:

- Date.
- Meal type.
- Menu items.
- Start time.
- End time.
- Description.
- Status.

### Business Rules

- Avoid duplicate meal schedules for the same meal type and date.
- Only Admin can create or modify menus.
- Residents can only view published menus.
- Past menus should remain accessible as historical records.

---

## MODULE 4: Meal Attendance

### Resident Features

- Mark breakfast attendance.
- Mark lunch attendance.
- Mark dinner attendance.
- Cancel attendance before the cutoff time.
- View previous attendance records.

### Admin Features

- View daily attendance.
- View meal-wise attendance.
- View resident attendance history.
- Manually correct attendance with audit logging.
- Generate attendance reports.

### Business Rules

- One attendance record per resident, date and meal type.
- Configure attendance cutoff times.
- Prevent residents from modifying attendance after the cutoff.
- Allow Admin override with a recorded reason.
- Approved leave should be integrated with meal attendance.
- Guest meals must be counted separately.
- Track expected meal quantities for kitchen planning.

---

## MODULE 5: Leave Management

### Resident Features

- Submit leave application.
- Select start and end dates.
- Enter leave reason.
- View leave status.
- Cancel eligible pending requests.

### Admin Features

- View leave requests.
- Approve or reject applications.
- Enter rejection reasons.
- View approved leaves.
- View previous leave history.

### Leave Status

- Pending.
- Approved.
- Rejected.
- Cancelled.

### Business Rules

- End date cannot be earlier than start date.
- Prevent duplicate overlapping leave requests.
- Approved leave should integrate with meal attendance.
- Maintain complete leave history.

---

## MODULE 6: Resident Payment Management

This is an important financial module. Implement it carefully.

The application will maintain payment records. It will not act as a digital wallet or payment gateway.

### A. Monthly Billing

Admin should be able to:

- Configure monthly room rent.
- Configure fixed or attendance-based mess charges.
- Add additional charges.
- Set billing periods.
- Set payment due dates.
- Preview generated bills.
- Confirm and generate bills.

Use a hybrid billing approach: the system prepares bills automatically, but Admin reviews and confirms them.

### B. Bill Structure

Each resident bill should contain:

- Resident reference.
- Billing period.
- Room rent.
- Mess charges.
- Guest meal charges.
- Additional charges.
- Discounts or adjustments, if authorized.
- Total payable amount.
- Amount paid.
- Remaining balance.
- Due date.
- Bill status.

### C. Payment Recording

Admin should be able to record payments using:

- Cash.
- UPI.
- Bank transfer.

For each transaction, record:

- Transaction ID.
- Resident reference.
- Payment date.
- Amount received.
- Payment method.
- External transaction reference, if applicable.
- Recorded by.
- Notes.

### D. Partial Payments

Support multiple payments against a single bill.

Example:

Bill amount: ₹7,000.

- First payment: ₹3,000.
- Second payment: ₹2,000.
- Third payment: ₹2,000.

Automatically calculate the remaining balance.

### E. Payment Allocation

Implement a separate payment allocation collection.

A payment may be allocated across multiple monthly bills, and a monthly bill may receive multiple payments.

Support oldest-due-first allocation by default, with Admin-authorized manual allocation.

### F. Bill Status

- Unpaid.
- Partially Paid.
- Paid.
- Overdue.

Calculate overdue status using the due date and outstanding balance.

### G. Resident Dashboard

Residents should see:

- Current monthly bill.
- Total charges.
- Amount paid.
- Outstanding balance.
- Previous bills.
- Payment history.
- Payment method.
- Receipt download.

### H. Important Financial Rules

- Prevent duplicate monthly bills for a resident.
- Prevent accidental overpayment by default.
- Keep each payment transaction as a separate immutable record.
- Do not silently edit or delete financial transactions.
- Use reversal or adjustment records for corrections.
- Maintain complete audit history.
- Use Decimal128 for stored monetary values.
- Use decimal.js for calculations.
- Use MongoDB transactions for payment and allocation operations.
- Ensure transaction operations are atomic.

### Required Collections

- residentBills
- billItems
- paymentTransactions
- paymentAllocations

---

## MODULE 7: Expense Management

Only Admin can create and manage expenses.

### Expense Features

- Add new expense.
- Edit permitted expense details.
- View expense history.
- Categorize expenses.
- Upload invoices and receipts.
- Track paid and unpaid expenses.
- Record partial payments.
- Generate monthly expense reports.

### Expense Categories

- Grocery.
- Vegetables.
- Dairy.
- Gas/Fuel.
- Electricity.
- Water.
- Maintenance.
- Cleaning.
- Staff Salary.
- Internet.
- Other.

Allow Admin to create custom categories.

### Expense Information

Each expense should contain:

- Expense ID.
- Title.
- Category.
- Description.
- Total amount.
- Expense date.
- Vendor/payee.
- Receipt attachment.
- Created by.
- Created timestamp.
- Payment status.

### Expense Payment Tracking

Maintain separate expense payment records.

Example:

Total grocery expense: ₹5,000.

- First payment: ₹3,000.
- Second payment: ₹2,000.

Track:

- Total expense incurred.
- Amount paid.
- Remaining payable amount.
- Payment history.
- Payment method.

### Business Rules

- One expense can have multiple payment records.
- Never count partial payments as separate full expenses.
- Distinguish expenses incurred from actual money paid.
- Maintain audit history.
- Restrict financial modifications to Admin.
- Support private invoice storage.

### Required Collections

- expenseCategories
- expenses
- expensePayments

---

## MODULE 8: Dish Voting & Food Feedback

### Admin Features

- Create food polls.
- Add multiple food options.
- Set poll start and end dates.
- View vote counts.
- Publish results.

### Resident Features

- View active polls.
- Vote for preferred dishes.
- View results.
- Rate food from 1 to 5 stars.
- Submit written feedback.

### Business Rules

- One vote per resident per poll.
- Prevent voting after the deadline.
- Allow vote changes only if configured.
- Keep voting results separate from food feedback.
- Admin can view feedback and average ratings.

---

## MODULE 9: Maintenance & Complaint Management

### Resident Features

- Submit complaints.
- Select complaint category.
- Enter description.
- Upload images.
- Track complaint status.
- Submit feedback after resolution.

### Complaint Categories

- Electrical.
- Plumbing.
- Cleaning.
- Furniture.
- Internet.
- Water supply.
- Other.

### Admin Features

- View all complaints.
- Assign priorities.
- Update complaint status.
- Assign maintenance staff, if applicable.
- Add resolution notes.
- View complaint history.

### Complaint Lifecycle

- Submitted.
- Under Review.
- In Progress.
- Resolved.
- Closed.

Maintain timestamps and status-change history.

---

## MODULE 10: Guest Meal Management

### Resident Features

- Submit guest meal requests.
- Select meal type.
- Enter guest quantity.
- Select required date.
- View request status.

### Admin Features

- Review requests.
- Approve or reject requests.
- Configure guest meal charges.
- View daily guest meal counts.
- Generate guest meal reports.

### Business Rules

- Guest meals must be separate from regular resident attendance.
- Approved guest meal charges should be added to the appropriate resident billing period.
- Prevent duplicate or invalid requests.
- Keep guest meal history.

---

## MODULE 11: Notifications & Announcements

### Admin Features

- Publish announcements.
- Announce menu changes.
- Notify residents about payment dues.
- Notify about leave approvals.
- Notify about complaint updates.

### Resident Features

- View notifications.
- View unread notifications.
- Mark notifications as read.
- View previous announcements.

Start with in-app notifications.

Keep email, SMS and push notifications as future enhancements.

---

## MODULE 12: Admin Dashboard & Reports

Create a centralized dashboard.

### Dashboard Statistics

- Total residents.
- Active residents.
- Today's expected meals.
- Today's meal attendance.
- Pending payments.
- Monthly charges generated.
- Total payments received.
- Monthly expenses.
- Pending expense payments.
- Pending complaints.
- Pending leave requests.

### Financial Analytics

- Monthly charges vs expenses.
- Amount received vs outstanding dues.
- Monthly expense trends.
- Category-wise expense distribution.
- Resident payment collection.
- Pending supplier payments.

Clearly distinguish:

1. Charges generated.
2. Actual payments received.
3. Expenses incurred.
4. Actual expenses paid.
5. Outstanding resident dues.
6. Pending supplier payables.

Do not incorrectly calculate billing surplus as cash balance.

### Other Reports

- Resident reports.
- Meal attendance reports.
- Leave reports.
- Guest meal reports.
- Complaint reports.
- Payment reports.
- Expense reports.

Provide date filters and PDF/Excel export.

---

# 7. Database Design Requirements

Use MongoDB with Mongoose.

Design schemas carefully before implementation.

Important considerations:

- Proper references between collections.
- Appropriate indexes.
- Unique constraints.
- Required fields.
- Schema validation.
- Timestamps.
- Pagination.
- Efficient queries.
- Avoid unnecessary population of large documents.
- Use aggregation pipelines for reporting where appropriate.
- Preserve financial and historical records.

Create a database relationship document explaining each collection and its relationships.

Use MongoDB transactions for operations that require atomicity.

Use a replica-set-enabled MongoDB environment for development and testing of transactional features.

Do not create unnecessary collections or duplicate data without a clear reason.

---

# 8. API Development Standards

Follow RESTful API conventions.

Use a consistent API response format.

Example success response:

{
"success": true,
"message": "Resident created successfully",
"data": {},
"meta": null
}

Example error response:

{
"success": false,
"message": "Validation failed",
"errors": []
}

Implement:

- Centralized error-handling middleware.
- Custom error classes.
- Request validation middleware.
- Authentication middleware.
- Authorization middleware.
- Pagination.
- Filtering.
- Sorting.
- Search.
- Consistent HTTP status codes.

Use versioned endpoints:

/api/v1/auth
/api/v1/residents
/api/v1/meals
/api/v1/attendance
/api/v1/leave
/api/v1/payments
/api/v1/expenses
/api/v1/complaints

Document APIs using Swagger/OpenAPI.

---

# 9. Exception Handling, Logging & Debugging

Implement proper application-level error handling.

### Backend Logging

Use Winston for structured logging.

Log:

- Application startup and shutdown.
- Database connections.
- API errors.
- Validation failures.
- Authentication failures.
- Financial transaction failures.
- Unexpected exceptions.
- Important administrative operations.

Use Morgan for HTTP request logging.

Maintain separate log levels:

- error
- warn
- info
- debug

Do not log passwords, JWTs, tokens, or sensitive personal data.

Implement centralized error handling instead of repetitive try/catch blocks in every controller.

Use proper asynchronous error propagation.

Handle uncaught exceptions and unhandled promise rejections safely.

Never expose internal stack traces or sensitive implementation details in production API responses.

---

# 10. Frontend UI/UX Requirements

Design a modern, clean and professional admin dashboard.

### Design Direction

- Modern SaaS dashboard.
- Clean typography.
- Consistent spacing.
- Clear visual hierarchy.
- Responsive layout.
- Accessible forms and controls.
- Light and dark theme support.
- Minimal unnecessary animations.

### Admin Layout

Include:

- Sidebar navigation.
- Top navigation bar.
- Profile menu.
- Notifications.
- Dashboard cards.
- Data tables.
- Search and filters.
- Charts.
- Forms and dialogs.

### Resident Layout

Include:

- Personal dashboard.
- Today's menu.
- Attendance controls.
- Payment summary.
- Leave requests.
- Complaints.
- Guest meal requests.
- Notifications.

### UI Standards

- Use shadcn/ui components.
- Use Lucide icons.
- Use reusable form components.
- Use React Hook Form and Zod.
- Use TanStack Query for server-state management.
- Use Zustand only for appropriate global client state.
- Use skeleton loaders.
- Implement empty states.
- Implement error states.
- Show meaningful success/error notifications.
- Add confirmation dialogs for destructive actions.

Never use browser alert() or confirm() as the primary application UI.

Avoid giant components. Break screens into smaller reusable components.

---

# 11. Testing Requirements

Every module must be tested before proceeding.

### Unit Tests

Test:

- Business logic.
- Validation.
- Utility functions.
- Financial calculations.
- Service methods.

### API Integration Tests

Test:

- Successful requests.
- Invalid requests.
- Unauthorized access.
- Forbidden access.
- Missing records.
- Duplicate records.
- Database failures.
- Transaction rollback.

### Important Financial Test Cases

1. Generate monthly bill.
2. Prevent duplicate billing.
3. Record full payment.
4. Record partial payment.
5. Record multiple payments.
6. Allocate payment across multiple bills.
7. Prevent overpayment.
8. Reverse an incorrect payment.
9. Generate expense record.
10. Record partial expense payment.
11. Calculate outstanding resident dues.
12. Calculate pending supplier payables.
13. Verify monthly financial reports.

### End-to-End Tests

Test complete user workflows:

- Resident registration and login.
- Admin resident creation.
- Monthly billing.
- Payment recording.
- Expense creation.
- Leave application and approval.
- Meal attendance.
- Complaint submission and resolution.

---

# 12. Development Methodology: Strict Module-wise Implementation

This section is extremely important.

Do not attempt to build all modules simultaneously.

Follow this development workflow:

### Step 1: Analyze Existing Project

Before writing code:

- Inspect the repository.
- Understand the existing architecture.
- Check installed dependencies.
- Identify existing modules.
- Review existing database schemas.
- Identify incomplete implementations.
- Avoid overwriting working code.

If the repository is empty, establish the project structure first.

### Step 2: Requirement Analysis

For the current module:

- Explain its purpose.
- Identify its subfeatures.
- Define business rules.
- Identify database entities.
- Define relationships.
- List API endpoints.
- Identify frontend screens.
- Identify dependencies on other modules.

If a requirement is ambiguous or has significant architectural consequences, ask me before implementation.

Do not silently invent important business rules.

### Step 3: Database Design

Prepare:

- Mongoose schemas.
- Field descriptions.
- References.
- Validation rules.
- Indexes.
- Example documents.

Explain important design decisions.

### Step 4: Backend Implementation

Implement:

- Models.
- Validators.
- Services.
- Controllers.
- Routes.
- Middleware.
- Error handling.
- Logging.

Follow separation of concerns.

Controllers should handle HTTP requests and responses. Business logic belongs in service layers.

### Step 5: Backend Testing

- Test all endpoints.
- Test validation.
- Test permissions.
- Test error handling.
- Test database operations.
- Fix all critical issues.

### Step 6: Frontend Implementation

Build:

- Pages.
- Reusable components.
- Forms.
- Tables.
- API integration.
- Loading states.
- Error states.
- Empty states.
- Responsive layouts.

### Step 7: Integration Testing

Verify complete frontend-to-backend workflows.

Ensure that the UI displays correct information and that backend authorization is enforced.

### Step 8: Documentation

Update:

- README.
- Environment variables documentation.
- API documentation.
- Database documentation.
- Module implementation notes.
- Testing instructions.

### Step 9: Completion Report

After completing each module, provide:

1. Features implemented.
2. Files created.
3. Files modified.
4. Database changes.
5. APIs created.
6. Tests executed.
7. Test results.
8. Known limitations.
9. Remaining tasks.

Wait for my approval before starting the next module.

---

# 13. Security Requirements

Follow secure development practices.

- Hash passwords with bcrypt.
- Protect API routes.
- Enforce server-side authorization.
- Validate every incoming request.
- Sanitize user-controlled input.
- Use Helmet.
- Implement rate limiting.
- Configure CORS carefully.
- Secure cookies.
- Protect against NoSQL injection.
- Prevent unauthorized file access.
- Restrict upload file types and sizes.
- Never expose environment secrets.
- Use least-privilege database access.
- Prevent residents from modifying financial records.
- Validate ownership of resident-specific records.

---

# 14. Environment Configuration

Use `.env` files for configuration.

Example:

NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

MONGODB_URI=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=

ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

LOG_LEVEL=debug

Do not hardcode secrets or credentials.

Provide `.env.example` without real secrets.

---

# 15. Important Project Restrictions

The following restrictions must be respected.

1. Do not implement a Digital Wallet.
2. Do not implement wallet balances or wallet transfers.
3. Do not implement mandatory online payment gateway integration.
4. Do not introduce unnecessary microservices.
5. Do not use Redux unless a genuine requirement arises.
6. Do not introduce GraphQL.
7. Do not introduce Redis without a demonstrated need.
8. Do not overcomplicate the architecture.
9. Do not duplicate business logic between frontend and backend.
10. Do not use mock data in place of real APIs in completed modules.
11. Do not delete existing working functionality when implementing new features.
12. Do not mark a module complete without testing it.
13. Do not silently modify existing database structures.
14. Do not store financial amounts using JavaScript floating-point arithmetic.
15. Do not expose resident financial information to other residents.

---

# 16. Initial Development Roadmap

Implement modules in this order:

| Phase | Module                         |
| ----- | ------------------------------ |
| 1     | Project setup and architecture |
| 2     | Authentication & Authorization |
| 3     | Resident Management            |
| 4     | Meal Management                |
| 5     | Meal Attendance                |
| 6     | Leave Management               |
| 7     | Resident Payment Management    |
| 8     | Expense Management             |
| 9     | Maintenance & Complaints       |
| 10    | Guest Meal Management          |
| 11    | Dish Voting & Feedback         |
| 12    | Notifications                  |
| 13    | Admin Dashboard & Reports      |
| 14    | Final integration and testing  |

---

# 17. First Task: Do Not Start Coding Immediately

Begin by performing the following tasks:

1. Analyze the complete project requirements.
2. Identify any missing or ambiguous business requirements.
3. Prepare a Software Requirements Specification (SRS).
4. Prepare a detailed module breakdown.
5. Prepare the database design and entity relationships.
6. Prepare the proposed API endpoint list.
7. Prepare the frontend page and component structure.
8. Prepare the development roadmap with dependencies.
9. Identify potential technical risks, especially in payment and attendance management.

Present these documents for review.

**Do not begin implementing all modules immediately.**

After I approve the architecture and initial requirements, start with Phase 1, then implement Phase 2 and continue sequentially.

Your goal is not merely to make MessMate functional. Your goal is to build a well-structured, secure, understandable and maintainable application that can be extended in the future without major architectural changes.

What changed in the architecture
Three decisions now have direct technical consequences:

1. Single location: No multi-tenant or branch-management complexity in Version 1. Resident, attendance, billing, and expense records belong to the same PG.
2. Admin-approved registration: New residents enter PENDING_APPROVAL. Approval is a separate administrative action, and pending accounts cannot use protected application features.
3. Configurable mess billing: Billing configuration must retain effective dates and historical snapshots. Changing the rate or billing method must not rewrite already confirmed bills
