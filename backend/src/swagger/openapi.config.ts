import { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';

/** Name of the JWT bearer security scheme used across guarded endpoints. */
export const BEARER_AUTH_SCHEME = 'bearerAuth';

/** Name of the HTTP-only refresh-cookie security scheme used by auth endpoints. */
export const REFRESH_COOKIE_SCHEME = 'refreshCookieAuth';

export function refreshCookieName(): string {
  return process.env.REFRESH_COOKIE_NAME || 'yuktara_refresh';
}

/**
 * Documentation is enabled outside production by default. In production it is
 * disabled unless explicitly enabled with SWAGGER_ENABLED=true, so public
 * docs are never accidentally exposed.
 */
export function isOpenApiEnabled(): boolean {
  const flag = process.env.SWAGGER_ENABLED;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

/** Configurable documentation route, e.g. SWAGGER_PATH=api/docs. */
export function openApiPath(): string {
  return (process.env.SWAGGER_PATH || 'api/docs').replace(/^\/+/, '');
}

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Yuktara Workforce Allocation API')
    .setDescription(
      'REST API for the Yuktara internal talent marketplace.\n\n' +
        '**Authentication:** most endpoints require an `Authorization: Bearer <accessToken>` ' +
        'header obtained from `POST /api/auth/login`. Access tokens are short-lived JWTs. ' +
        'The long-lived refresh token is transported exclusively in an HTTP-only cookie ' +
        '(path `/api/auth`) and is rotated on every `POST /api/auth/refresh` call.\n\n' +
        '**Authorization:** every endpoint declares the permission(s) enforced by the ' +
        'RBAC guard in its description; insufficient permissions return 403.\n\n' +
        '**Errors:** error responses share the `ApiErrorResponse` schema and include a ' +
        'correlation ID for log tracing.',
    )
    .setVersion('1.0.0')
    .addServer('http://localhost:4000', 'Local development')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      BEARER_AUTH_SCHEME,
    )
    .addCookieAuth(
      refreshCookieName(),
      { type: 'apiKey', in: 'cookie' },
      REFRESH_COOKIE_SCHEME,
    )
    .addTag('Auth', 'Login, token refresh, logout, and current principal')
    .addTag('Health', 'Service health probe (public)')
    .addTag('Projects', 'Project lifecycle management')
    .addTag('Resource Requests', 'Resource request portal, skills, and approval workflow')
    .addTag('Shortlists', 'Persistent per-request candidate shortlists')
    .addTag('Allocations', 'Matching engine and allocation lifecycle')
    .addTag('Skills', 'Skill catalog')
    .addTag('Employees', 'Employee profiles, self-service, and admin management')
    .addTag('Bulk Import', 'Employee CSV/XLSX bulk import (validate then process)')
    .addTag('Analytics', 'Utilization and workforce dashboards')
    .addTag('Notifications', 'Per-user notifications')
    .addTag('Audit Logs', 'Immutable audit trail and retention policies (read-only)')
    .addTag('Users & Roles', 'User administration and RBAC configuration')
    .build();
  return SwaggerModule.createDocument(app, config);
}

/**
 * Serves Swagger UI at the configured route and the raw OpenAPI JSON document
 * at `<route>-json`. This only exposes the generated document; it does not
 * alter guards, validation, or any application behavior.
 */
export function setupOpenApi(app: INestApplication): void {
  if (!isOpenApiEnabled()) {
    return;
  }
  const path = openApiPath();
  const document = buildOpenApiDocument(app);
  SwaggerModule.setup(path, app, document, {
    jsonDocumentUrl: `${path}-json`,
    swaggerOptions: { persistAuthorization: true },
  });
}
