/**
 * CJS stand-in for the ESM-only `@nestjs/swagger` package.
 *
 * NestJS 12 and `@nestjs/swagger` 12 ship as ES modules, which Jest 29 cannot
 * `require()` from CommonJS test files. The unit/controller suites do not
 * assert Swagger metadata, so they resolve the package to this stub, whose
 * decorators are no-ops.
 *
 * The OpenAPI document itself is still generated from the real package by the
 * ESM integration suite (`jest.integration.config.cjs`), so the published
 * schema is never affected by this stub.
 */

const noopDecorator = () => () => undefined;

const ApiBearerAuth = noopDecorator;
const ApiBody = noopDecorator;
const ApiConsumes = noopDecorator;
const ApiCookieAuth = noopDecorator;
const ApiOperation = noopDecorator;
const ApiParam = noopDecorator;
const ApiProperty = noopDecorator;
const ApiPropertyOptional = noopDecorator;
const ApiQuery = noopDecorator;
const ApiResponse = noopDecorator;
const ApiTags = noopDecorator;

class DocumentBuilder {
  setTitle() {
    return this;
  }

  setDescription() {
    return this;
  }

  setVersion() {
    return this;
  }

  addServer() {
    return this;
  }

  addBearerAuth() {
    return this;
  }

  addCookieAuth() {
    return this;
  }

  addTag() {
    return this;
  }

  build() {
    return {};
  }
}

const SwaggerModule = {
  createDocument: () => ({}),
  setup: () => undefined,
};

module.exports = {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiQuery,
  ApiResponse,
  ApiTags,
  DocumentBuilder,
  SwaggerModule,
};
