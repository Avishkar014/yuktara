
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

@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employeesService: EmployeesService,
    private readonly bulkImportService: BulkImportService,
  ) {}

  @RequirePermissions('employees.manage')
  @Post('bulk-import/preview')
  @UseInterceptors(bulkImportUpload)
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
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.getOwnProfile(user);
  }

  @RequirePermissions('employees.update.own')
  @Patch('me')
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SelfServiceEmployeeDto,
  ) {
    return this.employeesService.updateOwnProfile(user, body);
  }

  @RequirePermissions('employees.read.own')
  @Get('me/profile-completeness')
  async getMyProfileCompleteness(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.getOwnProfileCompleteness(user);
  }

  @RequirePermissions('employees.update.own')
  @Post('me/skills')
  async addMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddSkillDto,
  ) {
    return this.employeesService.addOwnSkill(user, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/skills/:skillId/proficiency')
  async updateMySkillProficiency(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skillId') skillId: string,
    @Body() body: UpdateSkillProficiencyDto,
  ) {
    return this.employeesService.updateOwnSkillProficiency(user, skillId, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/skills/:skillId')
  async removeMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skillId') skillId: string,
  ) {
    return this.employeesService.removeOwnSkill(user, skillId, user);
  }

  @RequirePermissions('employees.update.own')
  @Post('me/certifications')
  async addMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddCertificationDto,
  ) {
    return this.employeesService.addOwnCertification(user, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/certifications/:certId')
  async updateMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('certId') certId: string,
    @Body() body: UpdateCertificationDto,
  ) {
    return this.employeesService.updateOwnCertification(user, certId, body, user);
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/certifications/:certId')
  async removeMyCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('certId') certId: string,
  ) {
    return this.employeesService.removeOwnCertification(user, certId, user);
  }

  @RequirePermissions('employees.manage')
  @Post()
  async createEmployee(
    @Body() body: CreateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.createEmployee(body, user);
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get()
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
  async getEmployeeById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.getEmployeeById(id, this.employeeViewer(user));
  }

  @RequirePermissions('employees.read.all', 'employees.read.own')
  @Get(':id/profile-completeness')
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
  async activateEmployee(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.activateEmployee(id, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id')
  async updateEmployee(
    @Param('id') id: string,
    @Body() body: UpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.updateEmployee(id, body, user);
  }

  @RequirePermissions('employees.manage')
  @Delete(':id')
  async softDeleteEmployee(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.softDeleteEmployee(id, true, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':id/skills')
  async addEmployeeSkill(
    @Param('id') employeeId: string,
    @Body() body: AddSkillDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.addEmployeeSkill(employeeId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/skills/:skillId/proficiency')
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
  async removeEmployeeSkill(
    @Param('id') employeeId: string,
    @Param('skillId') skillId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.removeEmployeeSkill(employeeId, skillId, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':id/certifications')
  async addCertification(
    @Param('id') employeeId: string,
    @Body() body: AddCertificationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employeesService.addCertification(employeeId, body, user);
  }

  @RequirePermissions('employees.manage')
  @Put(':id/certifications/:certId')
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
