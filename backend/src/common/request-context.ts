import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export interface RequestContext {
  correlationId: string;
  ipAddress?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const getRequestContext = (): RequestContext | undefined =>
  storage.getStore();

export const runWithRequestContext = <T>(
  context: RequestContext,
  fn: () => T,
): T => storage.run(context, fn);

// Only propagate client-supplied correlation IDs that are safe to log/store.
const SAFE_CORRELATION_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const incoming = req.headers['x-correlation-id'];
  const correlationId =
    typeof incoming === 'string' && SAFE_CORRELATION_ID.test(incoming)
      ? incoming
      : randomUUID();

  // req.ip only reflects forwarded headers when Express "trust proxy" is
  // explicitly configured (TRUST_PROXY_HOPS). Otherwise it is the socket
  // peer address, so arbitrary X-Forwarded-For values are never trusted.
  const ipAddress = req.ip || req.socket?.remoteAddress || undefined;

  res.setHeader('x-correlation-id', correlationId);
  res.on('finish', () => {
    if (res.statusCode >= 400) {
      const expectedAuthFailure =
        res.statusCode === 401 &&
        req.path.endsWith('/auth/refresh');

      if (expectedAuthFailure) {
        return;
      }

      // Structured, secret-free failure log for diagnosability.
      console.warn(
        JSON.stringify({
          level: 'warn',
          correlationId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
        }),
      );
    }
  });

  storage.run({ correlationId, ipAddress }, () => next());
}
