/**
 * CJS stand-in for `@nestjs/throttler` (v6 ships CommonJS while NestJS 12
 * is ESM-only, so the two cannot be mixed inside a Jest ESM module graph).
 *
 * The application only calls `ThrottlerModule.forRoot(...)`; the actual rate
 * limiting is covered by the dedicated security suite, so the OpenAPI
 * integration suite only needs the module to resolve.
 */
class ThrottlerModule {
  static forRoot() {
    return {
      module: ThrottlerModule,
      providers: [],
      exports: [],
    };
  }
}

/** No-op guard: rate limiting is exercised by the dedicated security suite. */
class ThrottlerGuard {
  canActivate() {
    return true;
  }
}

/** No-op decorator factory used to opt endpoints out of throttling. */
const SkipThrottle = () => () => undefined;

module.exports = { SkipThrottle, ThrottlerGuard, ThrottlerModule };
