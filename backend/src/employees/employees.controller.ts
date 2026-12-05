
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  BadRequestException,
  InternalServerErrorException,
  UploadedFile,
  UseInterceptors,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './create-employee.dto';
import { UpdateEmployeeDto } from './update-employee.dto';
import { SelfServiceEmployeeDto } from './self-service-employee.dto';
import { AddSkillDto } from './add-skill.dto';
import { UpdateSkillProficiencyDto } from './update-skill-proficiency.dto';
import { AddCertificationDto } from './add-certification.dto';
import { UpdateCertificationDto } from './update-certification.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { BulkImportService } from './bulk-import/bulk-import.service';
import { BulkImportOptionsDto } from './bulk-import/bulk-import.dto';
import { UploadedFile as BulkUploadedFile } from './bulk-import/file-parser';
import { MAX_FILE_BYTES } from './bulk-import/bulk-import.schema';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  BulkImportReportResponseDto,
  BulkImportValidationResponseDto,
  CertificationResponseDto,
  EmployeeListResponseDto,
  EmployeeProfileCompletenessResponseDto,
  EmployeeProfileResponseDto,
  EmployeeResponseDto,
  EmployeeSelfProfileResponseDto,
  EmployeeSkillResponseDto,
} from './employee-response.dto';

const BULK_IMPORT_FILE_NAME = /\.(csv|xlsx)$/i;

function bulkImportFileFilter(
  _request: unknown,
  file: { originalname?: string },
  callback: (error: Error | null, acceptFile: boolean) => void,
) {
  // This cheap filename check limits what Multer accepts. The parser
  // independently validates the actual CSV/XLSX content before preview or
  // process, so MIME type and extension are never trusted as proof of type.
  if (!BULK_IMPORT_FILE_NAME.test(file.originalname ?? '')) {
    callback(
      new BadRequestException('Unsupported file type. Upload a .csv or .xlsx file.'),
      false,
    );
    return;
  }
  callback(null, true);
}

const bulkImportUpload = FileInterceptor('file', {
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter: bulkImportFileFilter,
});

@ApiTags('Employees')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employeesService: EmployeesService,
    private readonly bulkImportService: BulkImportService,
  ) {}

  @RequirePermissions('employees.manage')
  @Post('bulk-import/preview')
  @UseInterceptors(bulkImportUpload)
  @ApiTags('Bulk Import')
  @ApiOperation({
    summary: 'Validate a bulk-import file without writing (requires employees.manage)',
    description: 'Multipart upload of a .csv/.xlsx file; returns per-row validation results only.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'CSV or XLSX file' },
        allowExisting: { type: 'boolean', description: 'Allow extending existing employees' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Validation report; nothing is persisted.',
    type: BulkImportValidationResponseDto,
  })
  @ApiErrorResponses([400, 401, 403])
  async previewBulkImport(
    @UploadedFile() file: BulkUploadedFile | undefined,
    @Body() options: BulkImportOptionsDto,
  ) {
    // validate() parses and validates only; it never writes employee data.
    return this.bulkImportService.validate(file, options.allowExisting === true);
  }

  @RequirePermissions('employees.manage')
  @Post('bulk-import/process')
  @UseInterceptors(bulkImportUpload)
  @ApiTags('Bulk Import')
  @ApiOperation({
    summary: 'Process a previously validated bulk import (requires employees.manage)',
    description: 'Reparses and revalidates the upload server-side before any write.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiQuery({ name: 'reportFormat', required: false, enum: ['csv'], description: 'Return a CSV report download' })
  @ApiResponse({
    status: 200,
    description: 'Import report (JSON, or CSV when reportFormat=csv).',
    content: {
      'application/json': { schema: { $ref: '#/components/schemas/BulkImportReportResponseDto' } },
      'text/csv': { schema: { type: 'string' } },
    },
  })
  @ApiErrorResponses([400, 401, 403, 500])
  async processBulkImport(
    @UploadedFile() file: BulkUploadedFile | undefined,
    @Body() options: BulkImportOptionsDto,
    @CurrentUser() user: AuthenticatedUser,
    @Query('reportFormat') reportFormat?: string,
    @Res({ passthrough: true })
    response?: { setHeader(name: string, value: string): void },
  ) {
    if (reportFormat && reportFormat !== 'csv') {
      throw new BadRequestException('reportFormat must be "csv" when supplied');
    }

    // process() deliberately reparses and revalidates this upload. It never
    // accepts client-supplied preview results, actor IDs, or permissions.
    let report;
    try {
      report = await this.bulkImportService.process(
        file,
        options.allowExisting === true,
        user,
      );
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      // Do not reflect transaction, database, or audit implementation
      // details to API clients. The service's per-group transactions and
      // audit records remain the authoritative operational record.
      throw new InternalServerErrorException(
        'Bulk import processing could not be completed. Check the import report or audit log for details.',
      );
    }

    if (reportFormat === 'csv') {
      response?.setHeader('Content-Type', 'text/csv; charset=utf-8');
      response?.setHeader(
        'Content-Disposition',
        'attachment; filename="bulk-import-report.csv"',
      );
      return this.bulkImportService.buildReportCsv(report);
    }

    return report;
  }

  @RequirePermissions('employees.manage')
  @Get('bulk-import/template')
  @ApiTags('Bulk Import')
  @ApiOperation({ summary: 'Download the bulk-import CSV template (requires employees.manage)' })
  @ApiResponse({
    status: 200,
    description: 'CSV template file download.',
    content: { 'text/csv': { schema: { type: 'string' } } },
  })
  @ApiErrorResponses()
  downloadBulkImportTemplate(
    @Res({ passthrough: true })
    response?: { setHeader(name: string, value: string): void },
  ) {
    response?.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response?.setHeader(
      'Content-Disposition',
      'attachment; filename="employee-bulk-import-template.csv"',
    );
    return this.bulkImportService.buildTemplateCsv();
  }

  // -------------------------------------------------------------------------
  // Employee self-service. Identity always comes from the authenticated
  // principal (CurrentUser), never from the request body or path. Declared
  // before the ':id' routes so 'me' is not captured as an id.
  // -------------------------------------------------------------------------

  @RequirePermissions('employees.read.own')
  @Get('me')
  @ApiOperation({ summary: 'Get the caller\'s own employee profile' })
  @ApiResponse({
    status: 200,
    description: 'Own profile.',
    type: EmployeeProfileResponseDto,
  })
  @ApiErrorResponses([401, 404])
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.getOwnProfile(user);
  }

  @RequirePermissions('employees.update.own')
  @Patch('me')
  @ApiOperation({ summary: 'Update the caller\'s own profile (self-service)' })
  @ApiBody({ type: SelfServiceEmployeeDto })
  @ApiResponse({
    status: 200,
    description: 'The updated own profile.',
    type: EmployeeSelfProfileResponseDto,
  })
  @ApiErrorResponses([400, 401, 404])
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SelfServiceEmployeeDto,
  ) {
    return this.employeesService.updateOwnProfile(user, body);
  }

  @RequirePermissions('employees.read.own')
  @Get('me/profile-completeness')
  @ApiOperation({ summary: 'Profile completeness score for the caller' })
  @ApiResponse({
    status: 200,
    description: 'Completeness percentage and missing fields.',
    type: EmployeeProfileCompletenessResponseDto,
  })
  @ApiErrorResponses([401, 404])
  async getMyProfileCompleteness(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.getOwnProfileCompleteness(user);
  }

  @RequirePermissions('employees.update.own')
  @Post('me/skills')
  @ApiOperation({ summary: 'Add a skill to the caller\'s own profile' })
  @ApiBody({ type: AddSkillDto })
  @ApiResponse({
    status: 201,
    description: 'The added skill.',
    type: EmployeeSkillResponseDto,
  })
  @ApiErrorResponses([400, 401, 404, 409])
  async addMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddSkillDto,
  ) {
    return this.employeesService.addOwnSkill(user, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/skills/:skillId/proficiency')
  @ApiOperation({ summary: 'Update proficiency of an own skill' })
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiBody({ type: UpdateSkillProficiencyDto })
  @ApiResponse({
    status: 200,
    description: 'The updated skill proficiency.',
    type: EmployeeSkillResponseDto,
  })
  @ApiErrorResponses([400, 401, 404])
  async updateMySkillProficiency(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skillId') skillId: string,
    @Body() body: UpdateSkillProficiencyDto,
  ) {
    return this.employeesService.updateOwnSkillProficiency(user, skillId, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/skills/:skillId')
  @ApiOperation({ summary: 'Remove a skill from the caller\'s own profile' })
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiResponse({
    status: 200,
    description: 'The skill was removed. No response body is returned.',
    content: {},
  })
  @ApiErrorResponses([401, 404])
  async removeMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skillId') skillId: string,
  ) {
    return this.employeesService.removeOwnSkill(user, skillId, user);
  }

  @RequirePermissions('employees.update.own')
  @Post('me/certifications')
  @ApiOperation({ summary: 'Add a certification to the caller\'s own profile' })
  @ApiBody({ type: AddCertificationDto })
  @ApiResponse({
    status: 201,
    description: 'The added certification.',
    type: CertificationResponseDto,
  })
  @ApiErrorResponses([400, 401, 404, 409])
  async addMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddCertificationDto,
  ) {
    return this.employeesService.addOwnCertification(user, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/certifications/:certId')
  @ApiOperation({ summary: 'Update an own certification' })
  @ApiUuidParam('certId', 'Certification UUID')
  @ApiBody({ type: UpdateCertificationDto })
  @ApiResponse({
    status: 200,
    description: 'The updated certification.',
    type: CertificationResponseDto,
  })
  @ApiErrorResponses([400, 401, 404])
  async updateMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('certId') certId: string,
    @Body() body: UpdateCertificationDto,
  ) {
    return this.employeesService.updateOwnCertification(user, certId, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/certifications/:certId')
  @ApiOperation({ summary: 'Remove an own certification' })
  @ApiUuidParam('certId', 'Certification UUID')
  @ApiResponse({
    status: 200,
    description: 'The certification was removed. No response body is returned.',
    content: {},
  })
  @ApiErrorResponses([401, 404])
  async removeMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('certId') certId: string,
  ) {
    return this.employeesService.removeOwnCertification(user, certId, user);
  }

  @RequirePermissions('employees.manage')
  @Post()
  @ApiOperation({ summary: 'Create an employee (requires employees.manage)' })
  @ApiBody({ type: CreateEmployeeDto })
  @ApiResponse({
    status: 201,
    description: 'The created employee.',
    type: EmployeeResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 409])
  async createEmployee(
    @Body() body: CreateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.createEmployee(body, user);
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get()
  @ApiOperation({ summary: 'List employees (paginated, searchable)' })
  @ApiQuery({ name: 'page', required: false, schema: { type: 'integer', minimum: 1, default: 1 } })
  @ApiQuery({ name: 'limit', required: false, schema: { type: 'integer', minimum: 1, default: 10 } })
  @ApiQuery({ name: 'search', required: false, description: 'Free-text search' })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'INACTIVE'] })
  @ApiResponse({
    status: 200,
    description: 'Paginated employees.',
    type: EmployeeListResponseDto,
  })
  @ApiErrorResponses()
  async listEmployees(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    // Validate status query parameter
    if (status && status !== 'ACTIVE' && status !== 'INACTIVE') {
      throw new BadRequestException(
        'Invalid status parameter. Use "ACTIVE" or "INACTIVE".',
      );
    }

    return this.employeesService.listEmployees(
      page,
      limit,
      search,
      status as 'ACTIVE' | 'INACTIVE' | undefined,
      this.employeeViewer(user),
    );
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get(':id')
  @ApiOperation({ summary: 'Get an employee by id' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'The employee profile.',
    type: EmployeeProfileResponseDto,
  })
  @ApiErrorResponses()
  async getEmployeeById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.getEmployeeById(id, this.employeeViewer(user));
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get(':id/profile-completeness')
  @ApiOperation({ summary: 'Profile completeness for an employee' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'Completeness percentage and missing fields.',
    type: EmployeeProfileCompletenessResponseDto,
  })
  @ApiErrorResponses()
  async getEmployeeProfileCompleteness(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.getProfileCompleteness(
      id,
      this.employeeViewer(user),
    );
  }

  @RequirePermissions('employees.manage')
  @Post(':id/activate')
  @ApiOperation({ summary: 'Activate an employee (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'The activated employee.',
    type: EmployeeResponseDto,
  })
  @ApiErrorResponses()
  async activateEmployee(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.activateEmployee(id, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id')
  @ApiOperation({ summary: 'Update an employee (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiBody({ type: UpdateEmployeeDto })
  @ApiResponse({
    status: 200,
    description: 'The updated employee.',
    type: EmployeeResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  async updateEmployee(
    @Param('id') id: string,
    @Body() body: UpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.updateEmployee(id, body, user);
  }

  @RequirePermissions('employees.manage')
  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete an employee (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'The soft-deleted employee.',
    type: EmployeeResponseDto,
  })
  @ApiErrorResponses()
  async softDeleteEmployee(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.softDeleteEmployee(id, true, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':id/skills')
  @ApiOperation({ summary: 'Add a skill to an employee (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiBody({ type: AddSkillDto })
  @ApiResponse({
    status: 201,
    description: 'The added skill.',
    type: EmployeeSkillResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async addEmployeeSkill(
    @Param('id') employeeId: string,
    @Body() body: AddSkillDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.addEmployeeSkill(employeeId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/skills/:skillId/proficiency')
  @ApiOperation({ summary: 'Update an employee skill proficiency (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiBody({ type: UpdateSkillProficiencyDto })
  @ApiResponse({
    status: 200,
    description: 'The updated proficiency.',
    type: EmployeeSkillResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  async updateEmployeeSkillProficiency(
    @Param('id') employeeId: string,
    @Param('skillId') skillId: string,
    @Body() body: UpdateSkillProficiencyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.updateEmployeeSkillProficiency(
      employeeId,
      skillId,
      body,
      user,
    );
  }

  @RequirePermissions('employees.manage')
  @Delete(':id/skills/:skillId')
  @ApiOperation({ summary: 'Remove an employee skill (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('skillId', 'Skill UUID')
  @ApiResponse({
    status: 200,
    description: 'The skill was removed. No response body is returned.',
    content: {},
  })
  @ApiErrorResponses([401, 403, 404])
  async removeEmployeeSkill(
    @Param('id') employeeId: string,
    @Param('skillId') skillId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.removeEmployeeSkill(employeeId, skillId, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':id/certifications')
  @ApiOperation({ summary: 'Add a certification to an employee (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiBody({ type: AddCertificationDto })
  @ApiResponse({
    status: 201,
    description: 'The added certification.',
    type: CertificationResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async addCertification(
    @Param('id') employeeId: string,
    @Body() body: AddCertificationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.addCertification(employeeId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/certifications/:certId')
  @ApiOperation({ summary: 'Update an employee certification (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('certId', 'Certification UUID')
  @ApiBody({ type: UpdateCertificationDto })
  @ApiResponse({
    status: 200,
    description: 'The updated certification.',
    type: CertificationResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  async updateCertification(
    @Param('id') employeeId: string,
    @Param('certId') certId: string,
    @Body() body: UpdateCertificationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.updateCertification(
      employeeId,
      certId,
      body,
      user,
    );
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get(':id/certifications')
  @ApiOperation({ summary: 'List certifications of an employee' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'Certifications list.',
    type: [CertificationResponseDto],
  })
  @ApiErrorResponses()
  async listEmployeeCertifications(
    @Param('id') employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.listEmployeeCertifications(
      employeeId,
      this.employeeViewer(user),
    );
  }

  @RequirePermissions('employees.manage')
  @Delete(':id/certifications/:certId')
  @ApiOperation({ summary: 'Remove an employee certification (requires employees.manage)' })
  @ApiUuidParam('id', 'Employee UUID')
  @ApiUuidParam('certId', 'Certification UUID')
  @ApiResponse({
    status: 200,
    description: 'The certification was removed. No response body is returned.',
    content: {},
  })
  @ApiErrorResponses([401, 403, 404])
  async removeCertification(
    @Param('id') employeeId: string,
    @Param('certId') certId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.removeCertification(employeeId, certId, user);
  }

  private employeeViewer(user: AuthenticatedUser) {
    return {
      employeeId: user.employeeId,
      canReadAll: user.permissions.includes('employees.read.all'),
    };
  }
}
