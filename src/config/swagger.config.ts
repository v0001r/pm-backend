import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_BEARER_AUTH = 'access-token';

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('MERN PM Tool API')
    .setDescription(
      'Helpdesk / project management API with JWT authentication and role-based access control.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter JWT access token',
      },
      SWAGGER_BEARER_AUTH,
    )
    .addTag('Health', 'Service health checks')
    .addTag('Auth', 'Authentication and password management')
    .addTag('Users', 'User management (Admin)')
    .addTag('Categories', 'Ticket categories')
    .addTag('Tickets', 'Support tickets')
    .addTag('Customers', 'Customer directory for projects')
    .addTag('Projects', 'Project management')
    .addTag('Project Members', 'Project team assignments')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    useGlobalPrefix: true,
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
    customSiteTitle: 'MERN PM Tool API Docs',
  });
}
