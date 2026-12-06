import {
  getDocumentStoragePath,
  getCorsOrigins,
  getTrustProxyHops,
  validateRuntimeConfig,
} from './runtime-config';

function validEnvironment() {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:password@localhost:5432/yuktara',
    JWT_ACCESS_SECRET: 'a-secure-test-secret-with-at-least-32-characters',
    CORS_ORIGINS: 'http://localhost:5173',
    COOKIE_SECURE: 'false',
    TRUST_PROXY_HOPS: '0',
  };
}

describe('runtime configuration', () => {
  it('accepts valid non-production configuration', () => {
    expect(() => validateRuntimeConfig(validEnvironment())).not.toThrow();
  });

  it('requires secure refresh cookies in production', () => {
    expect(() =>
      validateRuntimeConfig({
        ...validEnvironment(),
        NODE_ENV: 'production',
        CORS_ORIGINS: 'https://app.example.com',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow('COOKIE_SECURE must be true in production');
  });

  it('rejects insecure production CORS origins', () => {
    expect(() =>
      validateRuntimeConfig({
        ...validEnvironment(),
        NODE_ENV: 'production',
        CORS_ORIGINS: 'http://app.example.com',
        COOKIE_SECURE: 'true',
      }),
    ).toThrow('CORS_ORIGINS must use HTTPS in production');
  });

  it('rejects wildcard CORS origins because credentials are enabled', () => {
    expect(() =>
      validateRuntimeConfig({
        ...validEnvironment(),
        CORS_ORIGINS: '*',
      }),
    ).toThrow('cannot contain a wildcard');
  });

  it('does not use the localhost development origin in production', () => {
    expect(
      getCorsOrigins({
        NODE_ENV: 'production',
      }),
    ).toEqual([]);
  });

  it('rejects invalid ports and proxy hop counts', () => {
    expect(() =>
      validateRuntimeConfig({
        ...validEnvironment(),
        PORT: '70000',
      }),
    ).toThrow('PORT must be an integer between 1 and 65535');

    expect(() =>
      validateRuntimeConfig({
        ...validEnvironment(),
        TRUST_PROXY_HOPS: '-1',
      }),
    ).toThrow('TRUST_PROXY_HOPS must be a non-negative integer');
  });

  it('normalizes trusted proxy hops only after validation', () => {
    expect(getTrustProxyHops({ TRUST_PROXY_HOPS: '2' })).toBe(2);
    expect(getTrustProxyHops({ TRUST_PROXY_HOPS: 'invalid' })).toBe(0);
  });

  it('resolves the document storage path outside frontend assets', () => {
    const defaultPath = getDocumentStoragePath({});
    expect(defaultPath).toMatch(/storage[\\/]employee-documents$/);
    expect(defaultPath).not.toMatch(/frontend[\\/]dist/);
    expect(getDocumentStoragePath({
      DOCUMENT_STORAGE_PATH: 'custom-documents',
    })).toMatch(/custom-documents$/);
  });
});
