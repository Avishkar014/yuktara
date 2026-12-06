import { Module } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { EmployeesController } from './employees.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { BulkImportService } from './bulk-import/bulk-import.service';
import { EmployeeMatchingDataController } from './employee-matching-data.controller';
import { EmployeeMatchingDataService } from './employee-matching-data.service';
import { EmployeeDocumentModule } from '../employee-documents/employee-document.module';

@Module({
  imports: [PrismaModule, EmployeeDocumentModule],
  controllers: [EmployeesController, EmployeeMatchingDataController],
  providers: [EmployeesService, BulkImportService, EmployeeMatchingDataService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
