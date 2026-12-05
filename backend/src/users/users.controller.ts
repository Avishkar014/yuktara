import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AssignRolesDto } from './dto/assign-roles.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { UsersService } from './users.service';
import {
  RolesAndPermissionsResponseDto,
  UserListResponseDto,
  UserResponseDto,
} from './dto/user-response.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';

@ApiTags('Users & Roles')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @RequirePermissions('users.manage')
  @Get()
  @ApiOperation({ summary: 'List users (requires users.manage)' })
  @ApiResponse({
    status: 200,
    description: 'List of users.',
    type: UserListResponseDto,
  })
  @ApiErrorResponses()
  listUsers() {
    return this.usersService.listUsers();
  }

  @RequirePermissions('users.manage')
  @Get('roles')
  @ApiOperation({ summary: 'List roles and their permissions (requires users.manage)' })
  @ApiResponse({
    status: 200,
    description: 'Roles with permission sets.',
    type: RolesAndPermissionsResponseDto,
  })
  @ApiErrorResponses()
  listRolesAndPermissions() {
    return this.usersService.listRolesAndPermissions();
  }

  @RequirePermissions('users.manage')
  @Put('roles/:roleId/permissions')
  @ApiOperation({ summary: 'Replace a role\'s permissions (requires users.manage)' })
  @ApiUuidParam('roleId', 'Role UUID')
  @ApiBody({ type: UpdateRolePermissionsDto })
  @ApiResponse({
    status: 200,
    description: 'The updated role.',
    type: RolesAndPermissionsResponseDto,
  })
  @ApiErrorResponses()
  updateRolePermissions(
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.updateRolePermissions(
      roleId,
      dto.permissionIds,
      actor,
    );
  }

  @RequirePermissions('users.manage')
  @Put(':id/roles')
  @ApiOperation({ summary: 'Assign roles to a user (requires users.manage)' })
  @ApiUuidParam('id', 'User UUID')
  @ApiBody({ type: AssignRolesDto })
  @ApiResponse({
    status: 200,
    description: 'The updated user.',
    type: UserResponseDto,
  })
  @ApiErrorResponses()
  assignRoles(
    @Param('id') userId: string,
    @Body() dto: AssignRolesDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.assignRoles(userId, dto.roleIds, actor);
  }

  @RequirePermissions('users.manage')
  @Post(':id/activate')
  @ApiOperation({ summary: 'Activate a user (requires users.manage)' })
  @ApiUuidParam('id', 'User UUID')
  @ApiResponse({
    status: 200,
    description: 'The activated user.',
    type: UserResponseDto,
  })
  @ApiErrorResponses()
  activateUser(
    @Param('id') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.setUserStatus(userId, 'ACTIVE', actor);
  }

  @RequirePermissions('users.manage')
  @Post(':id/deactivate')
  @ApiOperation({ summary: 'Deactivate a user (requires users.manage)' })
  @ApiUuidParam('id', 'User UUID')
  @ApiResponse({
    status: 200,
    description: 'The deactivated user.',
    type: UserResponseDto,
  })
  @ApiErrorResponses()
  deactivateUser(
    @Param('id') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.setUserStatus(userId, 'INACTIVE', actor);
  }
}
