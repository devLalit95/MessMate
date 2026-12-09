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
      },
    },
    apis: [],
  });
}
