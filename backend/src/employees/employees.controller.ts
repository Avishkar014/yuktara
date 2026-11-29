
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  BadRequestException,
} from '@nestjs/common';

import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './create-employee.dto';
import { UpdateEmployeeDto } from './update-employee.dto';
import { AddSkillDto } from './add-skill.dto';
import { UpdateSkillProficiencyDto } from './update-skill-proficiency.dto';
import { AddCertificationDto } from './add-certification.dto';
import { UpdateCertificationDto } from './update-certification.dto';

@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Post()
  async createEmployee(@Body() body: CreateEmployeeDto) {
    return this.employeesService.createEmployee(body);
  }

  @Get()
  async listEmployees(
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
    );
  }

  @Get(':id')
  async getEmployeeById(@Param('id') id: string) {
    return this.employeesService.getEmployeeById(id);
  }

  @Put(':id')
  async updateEmployee(
    @Param('id') id: string,
    @Body() body: UpdateEmployeeDto,
  ) {
    return this.employeesService.updateEmployee(id, body);
  }

  @Delete(':id')
  async softDeleteEmployee(@Param('id') id: string) {
    return this.employeesService.softDeleteEmployee(id);
  }

  @Post(':id/skills')
  async addEmployeeSkill(
    @Param('id') employeeId: string,
    @Body() body: AddSkillDto,
  ) {
    return this.employeesService.addEmployeeSkill(employeeId, body);
  }

  @Put(':id/skills/:skillId/proficiency')
  async updateEmployeeSkillProficiency(
    @Param('id') employeeId: string,
    @Param('skillId') skillId: string,
    @Body() body: UpdateSkillProficiencyDto,
  ) {
    return this.employeesService.updateEmployeeSkillProficiency(
      employeeId,
      skillId,
      body,
    );
  }

  @Delete(':id/skills/:skillId')
  async removeEmployeeSkill(
    @Param('id') employeeId: string,
    @Param('skillId') skillId: string,
  ) {
    return this.employeesService.removeEmployeeSkill(employeeId, skillId);
  }

  @Post(':id/certifications')
  async addCertification(
    @Param('id') employeeId: string,
    @Body() body: AddCertificationDto,
  ) {
    return this.employeesService.addCertification(employeeId, body);
  }

  @Put(':id/certifications/:certId')
  async updateCertification(
    @Param('id') employeeId: string,
    @Param('certId') certId: string,
    @Body() body: UpdateCertificationDto,
  ) {
    return this.employeesService.updateCertification(
      employeeId,
      certId,
      body,
    );
  }

  @Get(':id/certifications')
  async listEmployeeCertifications(@Param('id') employeeId: string) {
    return this.employeesService.listEmployeeCertifications(employeeId);
  }
}
