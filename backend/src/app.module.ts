import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { EmployeesModule } from './employees/employees.module';
import { ResourceRequestModule } from './resource-request/resource-request.module';
import { AllocationModule } from './allocations/allocation.module';

@Module({
  imports: [PrismaModule, EmployeesModule, ResourceRequestModule, AllocationModule],
  controllers: [HealthController],
})
export class AppModule {}