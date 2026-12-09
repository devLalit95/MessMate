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
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
    apis: [],
  });
}
