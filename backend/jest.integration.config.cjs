/**
 * ESM integration suite.
 *
 * NestJS 12 and `@nestjs/swagger` 12 are ES modules, so the specs that boot
 * the real application (OpenAPI document generation) must run with Jest's
 * native ESM support enabled through `--experimental-vm-modules`.
 *
 * Run with:
 *   node --experimental-vm-modules node_modules/jest/bin/jest.js \
 *     --config jest.integration.config.cjs --runInBand
 */
module.exports = {
  rootDir: 'src',
  testEnvironment: 'node',
  testRegex: 'swagger/(openapi-documentation|zz-dump-openapi)\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': [
      'ts-jest',
      {
        useESM: true,
        diagnostics: false,
        tsconfig: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          esModuleInterop: true,
          skipLibCheck: true,
          strict: false,
        },
      },
    ],
  },
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@nestjs/throttler$': '<rootDir>/../test/jest/nestjs-throttler-stub.cjs',
  },
};
