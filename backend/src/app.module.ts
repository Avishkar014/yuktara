import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { EmployeesModule } from './employees/employees.module';
import { ResourceRequestModule } from './resource-request/resource-request.module';
import { AllocationModule } from './allocations/allocation.module';
import { AuthModule } from './auth/auth.module';
import { SkillsModule } from './skills/skills.module';
import { ProjectsModule } from './projects/projects.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuditModule } from './audit/audit.module';
import { UsersModule } from './users/users.module';
import { CertificationReimbursementModule } from './certification-reimbursements/certification-reimbursement.module';
import { LearningModule } from './learning/learning.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    EmployeesModule,
    ResourceRequestModule,
    AllocationModule,
    SkillsModule,
    ProjectsModule,
    AnalyticsModule,
    NotificationsModule,
    AuditModule,
    UsersModule,
    CertificationReimbursementModule,
    LearningModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
