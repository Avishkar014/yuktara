export const LOGIN_THROTTLER_NAME = 'login';
export const REFRESH_THROTTLER_NAME = 'refresh';

export const AUTH_THROTTLERS = [
  {
    name: LOGIN_THROTTLER_NAME,
    ttl: 60_000,
    limit: 10,
    blockDuration: 60_000,
  },
  {
    name: REFRESH_THROTTLER_NAME,
    ttl: 60_000,
    limit: 30,
    blockDuration: 60_000,
  },
];
