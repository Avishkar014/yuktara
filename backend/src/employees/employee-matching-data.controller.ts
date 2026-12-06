import { Body, Controller, Delete, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  CreateDomainExperienceDto,
  UpdateDomainExperienceDto,
} from './domain-experience.dto';
import { UpdateEmployeePreferenceDto } from './employee-preference.dto';
import {
  EmployeeDomainExperienceResponseDto,
  EmployeePreferenceResponseDto,
} from './employee-response.dto';
import { EmployeeMatchingDataService } from './employee-matching-data.service';

@ApiTags('Employee matching data')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('employees')
export class EmployeeMatchingDataController {
  constructor(private readonly service: EmployeeMatchingDataService) {}

  @RequirePermissions('employees.update.own')
  @Post('me/domain-experience')
  @ApiOperation({ summary: "Add domain experience to the caller's own profile" })
  @ApiBody({ type: CreateDomainExperienceDto })
  @ApiResponse({ status: 201, type: EmployeeDomainExperienceResponseDto })
  @ApiErrorResponses([400, 401, 404, 409])
  createMyDomainExperience(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateDomainExperienceDto,
  ) {
    return this.service.createDomainExperience(user.employeeId ?? '', body, user);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/domain-experience/:experienceId')
  @ApiOperation({ summary: "Update the caller's own domain experience" })
  @ApiBody({ type: UpdateDomainExperienceDto })
  @ApiUuidParam('experienceId', 'Domain experience UUID')
  @ApiResponse({ status: 200, type: EmployeeDomainExperienceResponseDto })
  @ApiErrorResponses([400, 401, 404, 409])
  updateMyDomainExperience(
    @CurrentUser() user: AuthenticatedUser,
    @Param('experienceId') experienceId: string,
    @Body() body: UpdateDomainExperienceDto,
  ) {
    return this.service.updateDomainExperience(
      user.employeeId ?? '',
      experienceId,
      body,
      user,
    );
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/domain-experience/:experienceId')
  @HttpCode(204)
  @ApiOperation({ summary: "Remove domain experience from the caller's own profile" })
  @ApiUuidParam('experienceId', 'Domain experience UUID')
  @ApiResponse({ status: 204, description: 'Domain experience removed.' })
  @ApiErrorResponses([401, 404])
  deleteMyDomainExperience(
    @CurrentUser() user: AuthenticatedUser,
    @Param('experienceId') experienceId: string,
  ) {
    return this.service.deleteDomainExperience(
      user.employeeId ?? '',
      experienceId,
      user,
    );
  }

  @RequirePermissions('employees.update.own')
  @Put('me/preferences')
  @ApiOperation({ summary: "Update the caller's own matching preferences" })
  @ApiBody({ type: UpdateEmployeePreferenceDto })
  @ApiResponse({ status: 200, type: EmployeePreferenceResponseDto })
  @ApiErrorResponses([400, 401, 404])
  updateMyPreference(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateEmployeePreferenceDto,
  ) {
    return this.service.updatePreference(user.employeeId ?? '', body, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':id/domain-experience')
  @ApiOperation({ summary: 'Add domain experience to an employee' })
  @ApiBody({ type: CreateDomainExperienceDto })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({ status: 201, type: EmployeeDomainExperienceResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  createDomainExperience(
    @Param('id') employeeId: string,
    @Body() body: CreateDomainExperienceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.createDomainExperience(employeeId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/domain-experience/:experienceId')
  @ApiOperation({ summary: "Update an employee's domain experience" })
  @ApiBody({ type: UpdateDomainExperienceDto })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('experienceId', 'Domain experience UUID')
  @ApiResponse({ status: 200, type: EmployeeDomainExperienceResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  updateDomainExperience(
    @Param('id') employeeId: string,
    @Param('experienceId') experienceId: string,
    @Body() body: UpdateDomainExperienceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.updateDomainExperience(employeeId, experienceId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Delete(':id/domain-experience/:experienceId')
  @HttpCode(204)
  @ApiOperation({ summary: "Remove an employee's domain experience" })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('experienceId', 'Domain experience UUID')
  @ApiResponse({ status: 204, description: 'Domain experience removed.' })
  @ApiErrorResponses([401, 403, 404])
  deleteDomainExperience(
    @Param('id') employeeId: string,
    @Param('experienceId') experienceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.deleteDomainExperience(employeeId, experienceId, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/preferences')
  @ApiOperation({ summary: "Update an employee's matching preferences" })
  @ApiBody({ type: UpdateEmployeePreferenceDto })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({ status: 200, type: EmployeePreferenceResponseDto })
  @ApiErrorResponses([400, 401, 403, 404])
  updatePreference(
    @Param('id') employeeId: string,
    @Body() body: UpdateEmployeePreferenceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.updatePreference(employeeId, body, user);
  }
}
