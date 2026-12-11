import swaggerJsdoc from 'swagger-jsdoc';

export function createSwaggerSpec() {
  return swaggerJsdoc({
    definition: {
      openapi: '3.0.0',
      info: {
        title: 'MessMate API',
        version: '1.0.0',
        description: 'Smart Mess & PG Management System API',
      },
      servers: [{ url: '/api/v1' }],
      components: {
        securitySchemes: {
          accessCookie: {
            type: 'apiKey',
            in: 'cookie',
            name: 'messmate_access',
          },
        },
      },
      paths: {
        '/payments/me': {
          get: {
            summary: 'List the authenticated resident’s payment history',
            security: [{ accessCookie: [] }],
            responses: { 200: { description: 'Resident payment history' }, 401: { description: 'Authentication required' }, 403: { description: 'Resident role required' } },
          },
        },
        '/payments/{paymentId}/receipt': {
          get: {
            summary: 'Download a payment receipt as PDF (admin or payment owner)',
            security: [{ accessCookie: [] }],
            parameters: [{ name: 'paymentId', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { 200: { description: 'PDF receipt', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } }, 404: { description: 'Payment not found' } },
          },
        },
        '/dashboard': {
          get: {
            summary: 'Get the admin operations and financial dashboard',
            description: 'Monthly amounts use the selected month. Outstanding dues and supplier payables are current balances across all periods; expected meals exclude active residents on approved leave.',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'periodMonth', in: 'query', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' }, description: 'Month for charges, collections and expenses (YYYY-MM)' },
              { name: 'date', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Date for attendance and expected meals' },
            ],
            responses: { 200: { description: 'Dashboard statistics and analytics' }, 400: { description: 'Invalid filters' }, 403: { description: 'Admin role required' } },
          },
        },
        '/dashboard/reports/{reportType}': {
          get: {
            summary: 'Get or export an admin report as JSON, Excel, or PDF',
            description: 'The resident report filters by account creation date. Reports above 1,000 rows are rejected; narrow the date range.',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'reportType', in: 'path', required: true, schema: { type: 'string', enum: ['residents', 'attendance', 'leaves', 'guest-meals', 'complaints', 'payments', 'expenses'] } },
              { name: 'dateFrom', in: 'query', schema: { type: 'string', format: 'date' } },
              { name: 'dateTo', in: 'query', schema: { type: 'string', format: 'date' } },
              { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'xlsx', 'pdf'], default: 'json' } },
            ],
            responses: { 200: { description: 'Report generated' }, 400: { description: 'Invalid filters' }, 403: { description: 'Admin role required' }, 413: { description: 'Report exceeds the row limit' } },
          },
        },
        '/auth/register': {
          post: {
            summary: 'Submit a resident registration for admin approval',
            responses: {
              201: { description: 'Registration submitted' },
              400: { description: 'Invalid registration data' },
              409: { description: 'Email is already registered' },
            },
          },
        },
        '/auth/login': {
          post: {
            summary: 'Log in and receive HttpOnly session cookies',
            responses: {
              200: { description: 'Login successful' },
              401: { description: 'Invalid credentials' },
              403: { description: 'Account is not active' },
            },
          },
        },
        '/auth/refresh': {
          post: {
            summary: 'Rotate the refresh token and issue a new access token',
            responses: {
              200: { description: 'Session refreshed' },
              401: { description: 'Refresh token is invalid or expired' },
            },
          },
        },
        '/auth/logout': {
          post: {
            summary: 'Revoke the current refresh session',
            responses: { 200: { description: 'Logged out' } },
          },
        },
        '/auth/me': {
          get: {
            summary: 'Get the authenticated user profile',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Current user profile' },
              401: { description: 'Authentication required' },
            },
          },
        },
        '/auth/forgot-password': {
          post: {
            summary: 'Request a password reset',
            responses: {
              200: { description: 'Reset request accepted' },
              503: { description: 'Password reset delivery is unavailable' },
            },
          },
        },
        '/auth/reset-password': {
          post: {
            summary: 'Reset a password with a one-time token',
            responses: {
              200: { description: 'Password reset' },
              400: { description: 'Invalid or expired reset token' },
            },
          },
        },
        '/auth/change-password': {
          post: {
            summary: 'Change a password, including a required temporary password',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Password changed and session renewed' },
              400: { description: 'Current password is incorrect or input is invalid' },
            },
          },
        },
        '/auth/registrations': {
          get: {
            summary: 'List pending resident registrations',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Pending registrations' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/auth/registrations/{userId}/approve': {
          patch: {
            summary: 'Approve a pending resident registration',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'userId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Registration approved' },
              403: { description: 'Admin role required' },
              404: { description: 'Pending registration not found' },
            },
          },
        },
        '/auth/residents/{userId}/status': {
          patch: {
            summary: 'Activate or deactivate a resident account',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'userId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Resident status updated' },
              403: { description: 'Admin role required' },
              404: { description: 'Resident not found' },
            },
          },
        },
        '/residents': {
          get: {
            summary: 'Search, filter, and paginate residents (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident page' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Create a resident with a temporary password (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Resident created; password change required' },
              409: { description: 'Email is already registered' },
            },
          },
        },
        '/residents/me': {
          get: {
            summary: 'Get the current resident profile',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident profile' },
              403: { description: 'Resident role required' },
            },
          },
          patch: {
            summary: 'Update permitted fields on the current resident profile',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident profile updated' },
              400: { description: 'Invalid or restricted profile fields' },
            },
          },
        },
        '/residents/{residentId}': {
          get: {
            summary: 'Get a resident by ID (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'residentId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Resident profile' },
              404: { description: 'Resident not found' },
            },
          },
          patch: {
            summary: 'Update resident details (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'residentId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Resident updated' },
              400: { description: 'Invalid resident data' },
              404: { description: 'Resident not found' },
            },
          },
        },
        '/residents/{residentId}/status': {
          patch: {
            summary: 'Activate or deactivate a resident account (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'residentId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Resident status updated' },
              404: { description: 'Resident not found' },
            },
          },
        },
        '/meals': {
          get: {
            summary: 'List meal schedules; residents see published meals only',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Meal schedule list' },
              400: { description: 'Invalid date or filter values' },
            },
          },
          post: {
            summary: 'Create a meal schedule (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Meal created' },
              400: { description: 'Invalid meal data' },
              409: { description: 'Duplicate date and meal type' },
            },
          },
        },
        '/meals/{mealId}': {
          get: {
            summary: 'Get a meal schedule',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'mealId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Meal schedule' },
              404: { description: 'Meal not found' },
            },
          },
          patch: {
            summary: 'Update a meal schedule or publish/cancel it (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'mealId',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: {
              200: { description: 'Meal updated' },
              400: { description: 'Invalid meal data' },
              409: { description: 'Duplicate date and meal type' },
              404: { description: 'Meal not found' },
            },
          },
        },
          '/attendance/me': {
            get: {
              summary: 'Get the current resident attendance history',
              security: [{ accessCookie: [] }],
              responses: {
                200: { description: 'Resident attendance history' },
              },
            },
          },
          '/attendance/meals/{mealId}': {
            post: {
              summary: 'Mark current resident attendance as present',
              security: [{ accessCookie: [] }],
              parameters: [
                {
                  name: 'mealId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string' },
                },
              ],
              responses: {
                201: { description: 'Attendance marked' },
                400: { description: 'Attendance cutoff has passed' },
                409: { description: 'Attendance already marked' },
              },
            },
            delete: {
              summary: 'Cancel current resident attendance before cutoff',
              security: [{ accessCookie: [] }],
              parameters: [
                {
                  name: 'mealId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string' },
                },
              ],
              responses: {
                200: { description: 'Attendance cancelled' },
                400: { description: 'Attendance cutoff has passed' },
                404: { description: 'Attendance or published meal not found' },
              },
            },
          },
          '/attendance': {
            get: {
              summary: 'List and summarize meal attendance (admin)',
              security: [{ accessCookie: [] }],
              responses: {
                200: { description: 'Attendance records and status summary' },
                403: { description: 'Admin role required' },
              },
            },
          },
          '/attendance/{attendanceId}': {
            patch: {
              summary: 'Manually correct attendance with audit reason (admin)',
              security: [{ accessCookie: [] }],
              parameters: [
                {
                  name: 'attendanceId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string' },
                },
              ],
              responses: {
                200: { description: 'Attendance corrected' },
                400: { description: 'Invalid correction data' },
                404: { description: 'Attendance not found' },
              },
        },
            },
            '/leave': {
              post: {
                summary: 'Submit a leave application (resident)',
                security: [{ accessCookie: [] }],
                responses: {
                  201: { description: 'Leave application submitted' },
                  400: { description: 'Invalid leave date range or reason' },
                  409: { description: 'Overlapping leave exists' },
                },
              },
              get: {
                summary: 'List leave applications (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Leave applications and pagination metadata' },
                  403: { description: 'Admin role required' },
                },
              },
            },
            '/leave/me': {
              get: {
                summary: 'Get the current resident leave history',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Resident leave applications' },
                },
              },
            },
            '/leave/{leaveId}/cancel': {
              patch: {
                summary: 'Cancel a pending leave application (resident)',
                security: [{ accessCookie: [] }],
                parameters: [
                  { name: 'leaveId', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                  200: { description: 'Leave application cancelled' },
                  400: { description: 'Leave is no longer pending' },
                  404: { description: 'Leave application not found' },
                },
              },
            },
            '/leave/{leaveId}/approve': {
              patch: {
                summary: 'Approve a pending leave application (admin)',
                security: [{ accessCookie: [] }],
                parameters: [
                  { name: 'leaveId', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                  200: { description: 'Leave application approved and attendance synchronized' },
                  400: { description: 'Leave is no longer pending' },
                  404: { description: 'Leave application not found' },
                },
              },
            },
            '/leave/{leaveId}/reject': {
              patch: {
                summary: 'Reject a pending leave application (admin)',
                security: [{ accessCookie: [] }],
                parameters: [
                  { name: 'leaveId', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                  200: { description: 'Leave application rejected' },
                  400: { description: 'Invalid rejection reason or leave status' },
                  404: { description: 'Leave application not found' },
                },
              },
            },
            '/payments/bills/preview': {
              post: {
                summary: 'Preview monthly resident bills (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Calculated bill preview' },
                  400: { description: 'Invalid billing configuration' },
                  403: { description: 'Admin role required' },
                },
              },
            },
            '/payments/bills': {
              get: {
                summary: 'List monthly bills (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Resident bills' },
                  403: { description: 'Admin role required' },
                },
              },
              post: {
                summary: 'Confirm and generate monthly bills (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  201: { description: 'Monthly bills generated' },
                  400: { description: 'Invalid billing configuration' },
                  409: { description: 'A resident bill already exists for the period' },
                },
              },
            },
            '/payments/bills/me/summary': {
              get: {
                summary: 'Get the signed-in resident’s total outstanding bill balance',
                security: [{ accessCookie: [] }],
                responses: { 200: { description: 'Outstanding balance and bill count' }, 403: { description: 'Resident role required' } },
              },
            },
            '/payments/bills/me': {
              get: {
                summary: 'Get the current resident monthly bills',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Resident bill history' },
                },
              },
            },
            '/payments': {
              get: {
                summary: 'List recorded resident payments (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  200: { description: 'Payment history' },
                  403: { description: 'Admin role required' },
                },
              },
              post: {
                summary: 'Record a payment and allocate it to resident bills (admin)',
                security: [{ accessCookie: [] }],
                responses: {
                  201: { description: 'Payment recorded and allocated' },
                  400: { description: 'Invalid payment or allocation' },
                  404: { description: 'Resident not found' },
                },
              },
            },
        '/expenses/categories': {
          get: {
            summary: 'List built-in and custom expense categories (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Expense categories' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Create a custom expense category (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Expense category created' },
              409: { description: 'Category name already exists' },
            },
          },
        },
        '/expenses': {
          get: {
            summary: 'List expenses with optional category and date filters (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Expenses and pagination metadata' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Create an expense (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Expense created' },
              400: { description: 'Invalid expense data' },
            },
          },
        },
        '/expenses/reports/monthly': {
          get: {
            summary: 'Generate the monthly expense report (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              {
                name: 'periodMonth',
                in: 'query',
                required: true,
                schema: { type: 'string', pattern: '^\\d{4}-\\d{2}$' },
              },
            ],
            responses: {
              200: { description: 'Monthly incurred, paid, and outstanding totals' },
              400: { description: 'Invalid month' },
            },
          },
        },
        '/expenses/{expenseId}': {
          get: {
            summary: 'Get an expense and its payment history (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Expense and payments' },
              404: { description: 'Expense not found' },
            },
          },
          patch: {
            summary: 'Update expense details (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Expense updated with audit history' },
              400: { description: 'Invalid expense update' },
              404: { description: 'Expense not found' },
            },
          },
        },
        '/expenses/{expenseId}/payments': {
          get: {
            summary: 'List payments for an expense (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: { 200: { description: 'Expense payment history' } },
          },
          post: {
            summary: 'Record a full or partial expense payment (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              201: { description: 'Expense payment recorded' },
              400: { description: 'Payment exceeds the remaining amount' },
            },
          },
        },
        '/expenses/{expenseId}/receipt': {
          get: {
            summary: 'Download the private expense receipt (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Receipt file' },
              404: { description: 'Receipt not found' },
            },
          },
          post: {
            summary: 'Upload a private expense receipt (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            requestBody: {
              required: true,
              content: {
                'multipart/form-data': {
                  schema: {
                    type: 'object',
                    required: ['receipt'],
                    properties: {
                      receipt: { type: 'string', format: 'binary' },
                    },
                  },
                },
              },
            },
            responses: {
              200: { description: 'Receipt uploaded' },
              400: { description: 'Unsupported or missing receipt file' },
            },
          },
          delete: {
            summary: 'Remove an expense receipt (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'expenseId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: { 200: { description: 'Receipt removed' } },
          },
        },
        '/complaints': {
          get: {
            summary: 'List and filter complaints (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Complaint page and pagination metadata' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Submit a maintenance complaint with optional images (resident)',
            security: [{ accessCookie: [] }],
            requestBody: {
              required: true,
              content: {
                'multipart/form-data': {
                  schema: {
                    type: 'object',
                    required: ['category', 'description'],
                    properties: {
                      category: { type: 'string' },
                      description: { type: 'string' },
                      images: {
                        type: 'array',
                        items: { type: 'string', format: 'binary' },
                      },
                    },
                  },
                },
              },
            },
            responses: {
              201: { description: 'Complaint submitted' },
              400: { description: 'Invalid complaint details or image upload' },
              403: { description: 'Resident role required' },
            },
          },
        },
        '/complaints/me': {
          get: {
            summary: 'List the current resident complaints (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident complaints and pagination metadata' },
            },
          },
        },
        '/complaints/{complaintId}': {
          get: {
            summary: 'Get a complaint and status history (owner or admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'complaintId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Complaint details' },
              404: { description: 'Complaint not found' },
            },
          },
          patch: {
            summary: 'Update complaint status, priority, assignee, or resolution (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'complaintId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Complaint updated with history' },
              400: { description: 'Invalid complaint update' },
              403: { description: 'Admin role required' },
              404: { description: 'Complaint not found' },
            },
          },
        },
        '/complaints/{complaintId}/feedback': {
          post: {
            summary: 'Submit feedback after complaint resolution (resident)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'complaintId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Feedback submitted' },
              400: { description: 'Complaint has not been resolved' },
              409: { description: 'Feedback already exists' },
            },
          },
        },
        '/complaints/{complaintId}/images/{imageId}': {
          get: {
            summary: 'Download an attached image (complaint owner or admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'complaintId', in: 'path', required: true, schema: { type: 'string' } },
              { name: 'imageId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Private complaint image' },
              404: { description: 'Complaint or image not found' },
            },
          },
        },
        '/guest-meals/config': {
          get: {
            summary: 'Get active guest meal rates per meal type',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Guest meal charge configuration' },
            },
          },
          put: {
            summary: 'Configure guest meal rates per meal type (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Guest meal charges updated' },
              400: { description: 'Invalid charge amount' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/guest-meals': {
          get: {
            summary: 'List guest meal requests (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Guest meal requests and pagination metadata' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Submit a guest meal request (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Guest meal request submitted' },
              400: { description: 'Invalid guest meal request' },
              403: { description: 'Resident role required' },
              409: { description: 'Duplicate active guest meal request' },
            },
          },
        },
        '/guest-meals/me': {
          get: {
            summary: 'List current resident guest meal requests (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident guest meal requests and metadata' },
            },
          },
        },
        '/guest-meals/{guestMealId}/cancel': {
          patch: {
            summary: 'Cancel a pending guest meal request (resident)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'guestMealId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Guest meal request cancelled' },
              400: { description: 'Only pending requests can be cancelled' },
              404: { description: 'Guest meal request not found' },
            },
          },
        },
        '/guest-meals/{guestMealId}/approve': {
          patch: {
            summary: 'Approve a pending guest meal request (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'guestMealId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Guest meal request approved with locked charge' },
              400: { description: 'Only pending requests can be approved' },
              403: { description: 'Admin role required' },
              404: { description: 'Guest meal request not found' },
            },
          },
        },
        '/guest-meals/{guestMealId}/reject': {
          patch: {
            summary: 'Reject a pending guest meal request with reason (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'guestMealId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Guest meal request rejected' },
              400: { description: 'Invalid rejection reason or request state' },
              403: { description: 'Admin role required' },
              404: { description: 'Guest meal request not found' },
            },
          },
        },
        '/guest-meals/daily-counts': {
          get: {
            summary: 'Get daily guest meal counts by meal type (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Daily guest meal counts' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/guest-meals/reports': {
          get: {
            summary: 'Generate guest meal summary and resident charges report (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Guest meal report' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/voting/polls': {
          get: {
            summary: 'List food polls (admin sees all counts; residents see published results only)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Food polls and pagination metadata' },
            },
          },
          post: {
            summary: 'Create a dish voting poll (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Food poll created' },
              400: { description: 'Invalid poll details' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/voting/polls/{pollId}': {
          patch: {
            summary: 'Update poll status, end date, or vote-change setting (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'pollId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Food poll updated' },
              404: { description: 'Poll not found' },
            },
          },
        },
        '/voting/polls/{pollId}/publish-results': {
          patch: {
            summary: 'Publish poll results to residents (admin)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'pollId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Poll results published' },
              404: { description: 'Poll not found' },
            },
          },
        },
        '/voting/polls/{pollId}/vote': {
          post: {
            summary: 'Cast or update a vote in an open dish poll (resident)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'pollId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Vote recorded' },
              400: { description: 'Poll closed, past deadline, or invalid option' },
              409: { description: 'Already voted and vote changes disabled' },
            },
          },
        },
        '/voting/feedback': {
          get: {
            summary: 'View all food feedback and average ratings (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Food feedback list and rating summary' },
              403: { description: 'Admin role required' },
            },
          },
          post: {
            summary: 'Submit food star rating and written feedback (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Food feedback submitted' },
              400: { description: 'Invalid feedback payload' },
              409: { description: 'Duplicate feedback for date and meal type' },
            },
          },
        },
        '/voting/feedback/me': {
          get: {
            summary: 'List current resident food feedback (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Own food feedback and pagination metadata' },
            },
          },
        },
        '/notifications/announcements': {
          get: {
            summary: 'List published announcements (admin or resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Announcements and pagination metadata' },
            },
          },
          post: {
            summary: 'Publish an announcement or menu change broadcast (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Announcement published and active residents notified' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/notifications/payment-dues': {
          post: {
            summary: 'Send payment due reminders to residents with unpaid balances (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              201: { description: 'Payment due notifications sent' },
              403: { description: 'Admin role required' },
            },
          },
        },
        '/notifications/me': {
          get: {
            summary: 'List current resident notifications and unread count (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Resident notifications and unreadCount' },
            },
          },
        },
        '/notifications/me/read-all': {
          patch: {
            summary: 'Mark all unread notifications as read (resident)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Unread notifications marked as read' },
            },
          },
        },
        '/notifications/{notificationId}/read': {
          patch: {
            summary: 'Mark a single notification as read (resident)',
            security: [{ accessCookie: [] }],
            parameters: [
              { name: 'notificationId', in: 'path', required: true, schema: { type: 'string' } },
            ],
            responses: {
              200: { description: 'Notification marked as read' },
              404: { description: 'Notification not found' },
            },
          },
        },
        '/notifications': {
          get: {
            summary: 'List sent notifications (admin)',
            security: [{ accessCookie: [] }],
            responses: {
              200: { description: 'Notifications and pagination metadata' },
              403: { description: 'Admin role required' },
            },
          },
        },
      },
    },
    apis: [],
  });
}
