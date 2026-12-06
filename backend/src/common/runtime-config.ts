import { resolve } from 'path';

export interface RuntimeEnvironment {
  NODE_ENV?: string;
  PORT?: string;
  DATABASE_URL?: string;
  JWT_ACCESS_SECRET?: string;
  JWT_ACCESS_TTL_SECONDS?: string;
  JWT_REFRESH_TTL_DAYS?: string;
  REFRESH_COOKIE_NAME?: string;
  CORS_ORIGINS?: string;
  COOKIE_SECURE?: string;
  TRUST_PROXY_HOPS?: string;
  DOCUMENT_STORAGE_PATH?: string;
  RESOURCE_REQUEST_EXPIRY_DAYS?: string;
  RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED?: string;
  RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS?: string;
  [name: string]: string | undefined;
}

export function getDocumentStoragePath(
  env: RuntimeEnvironment = process.env,
): string {
  const configured = env.DOCUMENT_STORAGE_PATH?.trim();
  if (configured) {
    return resolve(process.cwd(), configured);
  }

  return resolve(process.cwd(), 'storage', 'employee-documents');
}

export function getCorsOrigins(env: RuntimeEnvironment = process.env): string[] {
  const configured = (env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured;
  }

  return env.NODE_ENV === 'production' ? [] : ['http://localhost:5173'];
}

export function getTrustProxyHops(
  env: RuntimeEnvironment = process.env,
): number {
  const value = env.TRUST_PROXY_HOPS;
  if (!value) {
    return 0;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

export function validateRuntimeConfig(
  env: RuntimeEnvironment = process.env,
): void {
  const missing = ['DATABASE_URL', 'JWT_ACCESS_SECRET'].filter(
    (name) => !env[name],
  );

  if (missing.length) {
    throw new Error(
      `Missing required runtime configuration: ${missing.join(', ')}. ` +
        'See backend/.env.example.',
    );
  }

  if (env.JWT_ACCESS_SECRET!.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters.');
  }

  if (!/^postgres(?:ql)?:\/\//i.test(env.DATABASE_URL!)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }

  validatePort(env.PORT);
  validatePositiveInteger(env.JWT_ACCESS_TTL_SECONDS, 'JWT_ACCESS_TTL_SECONDS');
  validatePositiveInteger(env.JWT_REFRESH_TTL_DAYS, 'JWT_REFRESH_TTL_DAYS');
  validateTrustProxyHops(env.TRUST_PROXY_HOPS);
  validateCookieSecure(env);
  validateCorsOrigins(env);
  validateExpiryConfiguration(env);
}

export function getResourceRequestExpiryDays(
  env: RuntimeEnvironment = process.env,
): number {
  const value = env.RESOURCE_REQUEST_EXPIRY_DAYS;
  if (!value) return 30;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 30;
}

export function getResourceRequestExpirySweepEnabled(
  env: RuntimeEnvironment = process.env,
): boolean {
  if (env.NODE_ENV === 'test') return false;
  const value = env.RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED;
  if (value === undefined || value === '') return true;
  return value === 'true';
}

export function getResourceRequestExpirySweepIntervalMs(
  env: RuntimeEnvironment = process.env,
): number {
  const value = env.RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS;
  if (!value) return 60 * 60 * 1000;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 60_000 ? parsed : 60 * 60 * 1000;
}

function validateExpiryConfiguration(env: RuntimeEnvironment): void {
  validateNonNegativeInteger(
    env.RESOURCE_REQUEST_EXPIRY_DAYS,
    'RESOURCE_REQUEST_EXPIRY_DAYS',
  );
  validatePositiveInteger(
    env.RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS,
    'RESOURCE_REQUEST_EXPIRY_SWEEP_INTERVAL_MS',
  );
  const enabled = env.RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED;
  if (enabled !== undefined && enabled !== 'true' && enabled !== 'false') {
    throw new Error(
      'RESOURCE_REQUEST_EXPIRY_SWEEP_ENABLED must be either true or false.',
    );
  }
}

function validateNonNegativeInteger(
  value: string | undefined,
  name: string,
): void {
  if (value === undefined || value === '') return;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer.`);
  }
}

function validatePort(value: string | undefined): void {
  if (value === undefined || value === '') {
    return;
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
}

function validatePositiveInteger(
  value: string | undefined,
  name: string,
): void {
  if (value === undefined || value === '') {
    return;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
}

function validateTrustProxyHops(value: string | undefined): void {
  if (value === undefined || value === '') {
    return;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
  }
}

function validateCookieSecure(env: RuntimeEnvironment): void {
  const value = env.COOKIE_SECURE;
  if (value !== undefined && value !== 'true' && value !== 'false') {
    throw new Error('COOKIE_SECURE must be either true or false.');
  }

  if (env.NODE_ENV === 'production' && value !== 'true') {
    throw new Error(
      'COOKIE_SECURE must be true in production so the refresh cookie is only sent over HTTPS.',
    );
  }
}

function validateCorsOrigins(env: RuntimeEnvironment): void {
  const origins = getCorsOrigins(env);

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error(
        'CORS_ORIGINS cannot contain a wildcard because credentialed requests are enabled.',
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`CORS_ORIGINS contains an invalid origin: ${origin}.`);
    }

    if (parsed.origin !== origin) {
      throw new Error(
        `CORS_ORIGINS must contain exact origins without paths: ${origin}.`,
      );
    }

    if (
      env.NODE_ENV === 'production' &&
      parsed.protocol !== 'https:'
    ) {
      throw new Error(
        `CORS_ORIGINS must use HTTPS in production: ${origin}.`,
      );
    }
  }
}
