import {
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
} from '@nestjs/swagger';

type SwaggerDecorator = ClassDecorator | MethodDecorator | PropertyDecorator;

/**
 * Applies several decorators to the same target.
 *
 * Implemented locally instead of using `applyDecorators` from
 * `@nestjs/common` so these helpers keep working in CommonJS Jest suites,
 * where the ESM-only NestJS 12 package cannot be loaded (those suites mock
 * `@nestjs/common`).
 */
function applyDecorators(...decorators: SwaggerDecorator[]): MethodDecorator {
  return (target, key, descriptor) => {
    for (const decorator of decorators) {
      if (target instanceof Function && !descriptor) {
        (decorator as ClassDecorator)(target);
        continue;
      }
      (decorator as MethodDecorator)(target, key, descriptor);
    }
  };
}

/**
 * Shared error response schema. `correlationId` matches the request-correlation
 * value emitted in logs for tracing.
 */
export class ApiErrorResponse {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({
    example: 'Validation failed (email must be an email)',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];

  @ApiPropertyOptional({ example: '7f3c2a10-...' })
  correlationId?: string;
}

const ERROR_DESCRIPTIONS: Record<number, string> = {
  400: 'Validation failed or malformed request.',
  401: 'Missing, invalid, or expired access token (or refresh cookie).',
  403: 'Authenticated, but lacking a required permission.',
  404: 'Resource not found.',
  409: 'Conflict with existing state.',
  429: 'Rate limit exceeded; retry later.',
  500: 'Unexpected server error.',
};

/**
 * Adds documented error responses for the given status codes, referencing the
 * shared ApiErrorResponse schema.
 */
export function ApiErrorResponses(
  statuses: number[] = [400, 401, 403, 404],
): MethodDecorator {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: ERROR_DESCRIPTIONS[status] ?? 'Error response.',
        type: ApiErrorResponse,
      }),
    ),
  );
}

/** Documents a UUID path parameter. */
export function ApiUuidParam(
  name: string,
  description = 'Resource identifier (UUID).',
): MethodDecorator {
  return ApiParam({
    name,
    description,
    schema: { type: 'string', format: 'uuid' },
  });
}

export { ApiProperty, ApiPropertyOptional };
