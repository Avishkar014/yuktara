import { Module } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { EmployeesController } from './employees.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { BulkImportService } from './bulk-import/bulk-import.service';

@Module({
  imports: [PrismaModule],
  controllers: [EmployeesController],
  providers: [EmployeesService, BulkImportService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
