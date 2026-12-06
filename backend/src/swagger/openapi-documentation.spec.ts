import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';
import { buildOpenApiDocument, isOpenApiEnabled } from './openapi.config';

/**
 * Verifies that the generated OpenAPI document covers every route actually
 * registered by the Nest application (and nothing extra), without opening a
 * database connection (PrismaService is replaced with an inert mock).
 */
describe('OpenAPI documentation', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.DATABASE_URL ||=
      'postgresql://placeholder:placeholder@localhost:5432/placeholder';
    process.env.JWT_ACCESS_SECRET ||= 'placeholder-secret-placeholder-secret-32';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  function registeredRoutes(): Set<string> {
    const express = app.getHttpAdapter().getInstance() as {
      // Express 5 exposes the lazily-created router as `router`; Express 4
      // used `_router`. Support both so the check works across versions.
      router?: { stack: Array<{ route?: { path: string; methods: Record<string, unknown> } }> };
      _router?: { stack: Array<{ route?: { path: string; methods: Record<string, unknown> } }> };
    };
    const routes = new Set<string>();
    const stack = express.router?.stack ?? express._router?.stack ?? [];
    for (const layer of stack) {
      if (!layer.route) continue;
      for (const method of Object.keys(layer.route.methods)) {
        if (method !== '_all') {
          // Express 5 keeps `:param` path syntax; OpenAPI documents `{param}`.
          const path = layer.route.path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
          routes.add(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    return routes;
  }

  it('documents every registered API route with matching methods', () => {
    const document = buildOpenApiDocument(app);
    const documented = new Set<string>();
    for (const [path, operations] of Object.entries(document.paths)) {
      for (const method of Object.keys(operations)) {
        documented.add(`${method.toUpperCase()} ${path}`);
      }
    }

    const registered = registeredRoutes();
    const missing = [...registered].filter((route) => !documented.has(route));
    const extra = [...documented].filter((route) => !registered.has(route));

    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
    expect(registered.size).toBeGreaterThan(50);
  });

  it('declares bearer and refresh-cookie security schemes', () => {
    const document = buildOpenApiDocument(app);
    expect(document.components?.securitySchemes?.['bearerAuth']).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(
      document.components?.securitySchemes?.['refreshCookieAuth'],
    ).toMatchObject({ type: 'apiKey', in: 'cookie' });
  });

  it('documents a success response for every registered route', () => {
    const document = buildOpenApiDocument(app);
    const noBodyResponses = new Set([
      'POST /api/auth/logout',
      'DELETE /api/employees/me/skills/{skillId}',
      'DELETE /api/employees/me/certifications/{certId}',
      'DELETE /api/employees/me/domain-experience/{experienceId}',
      'DELETE /api/employees/{id}/skills/{skillId}',
      'DELETE /api/employees/{id}/certifications/{certId}',
      'DELETE /api/employees/{id}/domain-experience/{experienceId}',
    ]);
    const missingSuccessResponses: string[] = [];
    const missingSuccessSchemas: string[] = [];

    for (const [path, operations] of Object.entries(document.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const route = `${method.toUpperCase()} ${path}`;
        const success = Object.entries(operation.responses).find(
          ([status]) => Number(status) >= 200 && Number(status) < 300,
        );
        if (!success) {
          missingSuccessResponses.push(route);
          continue;
        }

        const response = success[1] as {
          content?: Record<string, { schema?: unknown }>;
        };
        const hasSchema = Object.values(
          response.content ?? {},
        ).some(
          (mediaType) => Boolean(mediaType.schema),
        );
        if (!hasSchema && !noBodyResponses.has(route)) {
          missingSuccessSchemas.push(route);
        }
      }
    }

    expect(missingSuccessResponses).toEqual([]);
    expect(missingSuccessSchemas).toEqual([]);
    expect(Object.keys(document.paths)).toHaveLength(84);
    expect(Object.keys(document.components?.schemas ?? {})).toHaveLength(158);
  });

  it('is disabled in production unless explicitly enabled', () => {
    const nodeEnv = process.env.NODE_ENV;
    const flag = process.env.SWAGGER_ENABLED;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.SWAGGER_ENABLED;
      expect(isOpenApiEnabled()).toBe(false);
      process.env.SWAGGER_ENABLED = 'true';
      expect(isOpenApiEnabled()).toBe(true);
      process.env.SWAGGER_ENABLED = 'false';
      process.env.NODE_ENV = 'development';
      expect(isOpenApiEnabled()).toBe(false);
      delete process.env.SWAGGER_ENABLED;
      expect(isOpenApiEnabled()).toBe(true);
    } finally {
      process.env.NODE_ENV = nodeEnv;
      if (flag === undefined) delete process.env.SWAGGER_ENABLED;
      else process.env.SWAGGER_ENABLED = flag;
    }
  });
});
