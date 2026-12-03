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

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @RequirePermissions('users.manage')
  @Get()
  listUsers() {
    return this.usersService.listUsers();
  }

  @RequirePermissions('users.manage')
  @Get('roles')
  listRolesAndPermissions() {
    return this.usersService.listRolesAndPermissions();
  }

  @RequirePermissions('users.manage')
  @Put('roles/:roleId/permissions')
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
  assignRoles(
    @Param('id') userId: string,
    @Body() dto: AssignRolesDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.assignRoles(userId, dto.roleIds, actor);
  }

  @RequirePermissions('users.manage')
  @Post(':id/activate')
  activateUser(
    @Param('id') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.setUserStatus(userId, 'ACTIVE', actor);
  }

  @RequirePermissions('users.manage')
  @Post(':id/deactivate')
  deactivateUser(
    @Param('id') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.setUserStatus(userId, 'INACTIVE', actor);
  }
}
