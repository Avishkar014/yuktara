require('reflect-metadata');

const assert = require('node:assert/strict');
const { afterEach, beforeEach, describe, test } = require('node:test');
const { UnauthorizedException } = require('@nestjs/common');
const { Test } = require('@nestjs/testing');
const { ThrottlerModule } = require('@nestjs/throttler');

const {
  AuthController,
} = require('../dist/auth/auth.controller');
const { AuthService } = require('../dist/auth/auth.service');
const {
  FailedLoginThrottleGuard,
} = require('../dist/auth/failed-login-throttle.guard');
const {
  FAILED_LOGIN_THROTTLE_OPTIONS,
  FailedLoginThrottleService,
} = require('../dist/auth/failed-login-throttle.service');
const {
  LOGIN_THROTTLER_NAME,
  REFRESH_THROTTLER_NAME,
} = require('../dist/auth/throttler.config');
const {
  configureHttpSecurity,
} = require('../dist/security/http-security');

describe('authentication security', () => {
  let app;
  let baseUrl;
  let authService;

  beforeEach(() => {
    process.env.CORS_ORIGINS = 'http://allowed.example.test';
    process.env.TRUST_PROXY_HOPS = '0';
  });

  afterEach(async () => {
    await app?.close();
    delete process.env.CORS_ORIGINS;
    delete process.env.TRUST_PROXY_HOPS;
  });

  async function createApp(options = {}) {
    authService = {
      login: async () => undefined,
      refresh: async () => undefined,
      logout: async () => undefined,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          {
            name: LOGIN_THROTTLER_NAME,
            ttl: 60_000,
            limit: options.loginLimit ?? 10,
            blockDuration: 60_000,
          },
          {
            name: REFRESH_THROTTLER_NAME,
            ttl: 60_000,
            limit: options.refreshLimit ?? 30,
            blockDuration: 60_000,
          },
        ]),
      ],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        FailedLoginThrottleService,
        FailedLoginThrottleGuard,
        {
          provide: FAILED_LOGIN_THROTTLE_OPTIONS,
          useValue:
            options.failedLogin ??
            {
              thresholds: [100],
              blockDurationsMs: [60_000],
            },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    configureHttpSecurity(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  }

  function loginRequest(email = 'person@example.com') {
    return fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'wrong-password' }),
    });
  }

  test('rate limits repeated public login requests', async () => {
    await createApp({ loginLimit: 2 });
    authService.login = async () => {
      throw new UnauthorizedException('Invalid email or password');
    };

    assert.equal((await loginRequest()).status, 401);
    assert.equal((await loginRequest()).status, 401);
    const limited = await loginRequest();

    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after-login'));
  });

  test('progressively throttles repeated failed login attempts', async () => {
    await createApp({
      failedLogin: {
        thresholds: [2],
        blockDurationsMs: [60_000],
      },
    });
    const capturedContexts = [];
    authService.login = async (_dto, context) => {
      capturedContexts.push(context);
      throw new UnauthorizedException('Invalid email or password');
    };

    assert.equal((await loginRequest()).status, 401);
    assert.equal((await loginRequest()).status, 401);
    assert.equal(capturedContexts[0].ipAddress, capturedContexts[1].ipAddress);
    const throttle = app.get(FailedLoginThrottleService);
    assert.equal(
      throttle.getFailureCount(
        'person@example.com',
        capturedContexts[1].ipAddress,
      ),
      2,
    );
    const limited = await loginRequest();

    assert.equal(limited.status, 429);
    assert.equal(
      (await limited.json()).message,
      'Too many authentication attempts. Please try again later.',
    );
  });

  test('rate limits public refresh requests', async () => {
    await createApp({ refreshLimit: 2 });
    authService.refresh = async () => {
      throw new UnauthorizedException('Refresh session is invalid or expired');
    };

    const refresh = () =>
      fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
      });

    assert.equal((await refresh()).status, 401);
    assert.equal((await refresh()).status, 401);
    assert.equal((await refresh()).status, 429);
  });

  test('sets security headers, preserves CORS, and rotates the refresh cookie', async () => {
    await createApp();
    authService.login = async () => ({
      accessToken: 'access-token',
      refreshToken: 'rotated-refresh-token',
      user: {
        id: 'user-1',
        email: 'person@example.com',
        displayName: 'Example Person',
        employeeId: null,
        roles: ['EMPLOYEE'],
        permissions: [],
      },
    });

    const response = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://allowed.example.test',
      },
      body: JSON.stringify({
        email: 'person@example.com',
        password: 'correct-password',
      }),
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(
      response.headers.get('content-security-policy').includes("default-src 'self'"),
    );
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      'http://allowed.example.test',
    );
    assert.ok(response.headers.get('set-cookie').includes('HttpOnly'));
    assert.ok(response.headers.get('set-cookie').includes('SameSite=Lax'));
    assert.ok(response.headers.get('set-cookie').includes('Path=/api/auth'));
    assert.equal(
      (await response.json()).accessToken,
      'access-token',
    );
  });

  test('does not trust arbitrary forwarded IP headers without configured proxy hops', async () => {
    await createApp();
    let capturedContext;
    authService.login = async (_dto, context) => {
      capturedContext = context;
      return {
        accessToken: 'access-token',
        refreshToken: 'rotated-refresh-token',
        user: {
          id: 'user-1',
          email: 'person@example.com',
          displayName: 'Example Person',
          employeeId: null,
          roles: ['EMPLOYEE'],
          permissions: [],
        },
      };
    };

    await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '203.0.113.77',
      },
      body: JSON.stringify({
        email: 'person@example.com',
        password: 'correct-password',
      }),
    });

    assert.ok(capturedContext?.ipAddress);
    assert.notEqual(capturedContext.ipAddress, '203.0.113.77');
  });

  test('resets progressive login backoff after the cooldown', () => {
    let now = 1_000_000;
    const service = new FailedLoginThrottleService({
      thresholds: [2],
      blockDurationsMs: [1_000],
      now: () => now,
    });

    service.recordFailure('person@example.com', '192.0.2.10');
    service.recordFailure('person@example.com', '192.0.2.10');
    assert.equal(
      service.getRetryAfterSeconds('person@example.com', '192.0.2.10'),
      1,
    );

    now += 1_001;
    assert.equal(
      service.getRetryAfterSeconds('person@example.com', '192.0.2.10'),
      0,
    );
    assert.equal(
      service.getFailureCount('person@example.com', '192.0.2.10'),
      2,
    );
  });

  test('clears failed login history after a successful login', () => {
    const service = new FailedLoginThrottleService({
      thresholds: [2],
      blockDurationsMs: [1_000],
    });

    service.recordFailure('person@example.com', '192.0.2.10');
    service.recordFailure('person@example.com', '192.0.2.10');
    service.recordSuccess('person@example.com', '192.0.2.10');

    assert.equal(
      service.getRetryAfterSeconds('person@example.com', '192.0.2.10'),
      0,
    );
  });
});
