import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Role assignment attached to a user. */
export class UserRoleAssignmentDto {
  @ApiProperty({ format: 'uuid', example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  id: string;

  @ApiProperty({ example: 'ADMIN' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Full administrative access' })
  description: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-01T09:30:00.000Z' })
  assignedAt: Date;
}

/** User record as returned by the users endpoints. */
export class UserResponseDto {
  @ApiProperty({ format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  id: string;

  @ApiProperty({ example: 'jane.doe@example.test' })
  email: string;

  @ApiProperty({ example: 'Jane Doe' })
  displayName: string;

  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE', 'LOCKED'], example: 'ACTIVE' })
  status: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, example: 'b2f1c0de-1234-4abc-9def-0123456789ab', description: 'Linked employee profile, if any' })
  employeeId: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true, example: '2026-12-01T18:45:00.000Z' })
  lastLoginAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-10-05T12:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-04T08:15:00.000Z' })
  updatedAt: Date;

  @ApiProperty({ type: [UserRoleAssignmentDto] })
  roles: UserRoleAssignmentDto[];
}

/** List response for GET /users. */
export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  data: UserResponseDto[];

  @ApiProperty({ example: 6, description: 'Total number of users' })
  total: number;
}

/** Role with its permission keys. */
export class RoleResponseDto {
  @ApiProperty({ format: 'uuid', example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  id: string;

  @ApiProperty({ example: 'RESOURCE_MANAGER' })
  name: string;

  @ApiProperty({ nullable: true, example: 'Manages resource requests and allocations' })
  description: string | null;

  @ApiProperty({ type: [String], example: ['requests.read', 'requests.approve'], description: 'Permission keys granted to the role' })
  permissions: string[];
}

/** Permission catalog entry. */
export class PermissionResponseDto {
  @ApiProperty({ format: 'uuid', example: '1f2d3c4b-5a69-4789-8abc-0def12345678' })
  id: string;

  @ApiProperty({ example: 'requests.read', description: 'Stable permission key used by RBAC guards' })
  key: string;

  @ApiProperty({ nullable: true, example: 'Read resource requests' })
  description: string | null;
}

/** Response for GET /users/roles and PUT /users/roles/:roleId/permissions. */
export class RolesAndPermissionsResponseDto {
  @ApiProperty({ type: [RoleResponseDto] })
  roles: RoleResponseDto[];

  @ApiProperty({ type: [PermissionResponseDto] })
  permissions: PermissionResponseDto[];
}
