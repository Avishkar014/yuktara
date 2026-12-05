import { ApiProperty } from '@nestjs/swagger';

/** Publicly safe representation of the authenticated principal. */
export class AuthenticatedUserResponseDto {
  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  id: string;

  @ApiProperty({ format: 'email', example: 'resource.manager@example.com' })
  email: string;

  @ApiProperty({ example: 'Resource Manager' })
  displayName: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: '6c7e6e2e-0b6a-4e1a-9a1c-7f5c9b7f6d21',
    description: 'Linked employee UUID; null when the account has no employee profile',
  })
  employeeId: string | null;

  @ApiProperty({ type: [String], example: ['RESOURCE_MANAGER'] })
  roles: string[];

  @ApiProperty({
    type: [String],
    example: ['allocations.read', 'allocations.manage'],
  })
  permissions: string[];
}

/**
 * Login and refresh response.
 *
 * The rotating refresh token is deliberately absent: it is transported only
 * in the HTTP-only refresh cookie.
 */
export class AuthSessionResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.<token-placeholder>',
    description: 'Short-lived bearer access token; the refresh token is not returned in the body',
  })
  accessToken: string;

  @ApiProperty({ type: AuthenticatedUserResponseDto })
  user: AuthenticatedUserResponseDto;
}
