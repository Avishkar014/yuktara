import {
  getRequestContext,
  requestContextMiddleware,
} from './request-context';

const makeResponse = () => {
  const headers: Record<string, string> = {};
  return {
    statusCode: 200,
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    on: jest.fn(),
    headers,
  } as any;
};

describe('requestContextMiddleware', () => {
  it('propagates a safe client correlation ID into the context and response', (done) => {
    const req = {
      headers: { 'x-correlation-id': 'client-corr-42' },
      ip: '198.51.100.9',
      method: 'GET',
      path: '/api/audit-logs',
    } as any;
    const res = makeResponse();

    requestContextMiddleware(req, res, () => {
      const context = getRequestContext();
      expect(context?.correlationId).toBe('client-corr-42');
      expect(context?.ipAddress).toBe('198.51.100.9');
      expect(res.headers['x-correlation-id']).toBe('client-corr-42');
      done();
    });
  });

  it('replaces unsafe correlation IDs with a generated UUID', (done) => {
    const req = {
      headers: { 'x-correlation-id': '<script>alert(1)</script>' },
      ip: '198.51.100.9',
      method: 'GET',
      path: '/api/audit-logs',
    } as any;
    const res = makeResponse();

    requestContextMiddleware(req, res, () => {
      const context = getRequestContext();
      expect(context?.correlationId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      done();
    });
  });

  it('falls back to the socket address when req.ip is unavailable', (done) => {
    const req = {
      headers: {},
      socket: { remoteAddress: '192.0.2.44' },
      method: 'GET',
      path: '/api/health',
    } as any;
    const res = makeResponse();

    requestContextMiddleware(req, res, () => {
      expect(getRequestContext()?.ipAddress).toBe('192.0.2.44');
      done();
    });
  });

  it('does not warn for an expected refresh-session rejection', (done) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const req = {
      headers: {},
      socket: { remoteAddress: '192.0.2.44' },
      method: 'POST',
      path: '/api/auth/refresh',
    } as any;
    const res = makeResponse();

    requestContextMiddleware(req, res, () => {
      const finishHandler = (res.on as jest.Mock).mock.calls[0][1];
      res.statusCode = 401;
      finishHandler();
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
      done();
    });
  });
});
