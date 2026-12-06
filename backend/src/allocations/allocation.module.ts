import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AllocationService } from './allocation.service';
import { AllocationController } from './allocation.controller';
import { MatchingService } from './matching.service';
import { ResourceRequestModule } from '../resource-request/resource-request.module';
import { ResourceRequestShortlistService } from './resource-request-shortlist.service';
import { ResourceRequestShortlistController } from './resource-request-shortlist.controller';
import { AutoAllocationService } from './auto-allocation.service';

@Module({
  imports: [PrismaModule, ResourceRequestModule],
  controllers: [AllocationController, ResourceRequestShortlistController],
  providers: [
    AllocationService,
    MatchingService,
    ResourceRequestShortlistService,
    AutoAllocationService,
  ],
  exports: [AllocationService, MatchingService, AutoAllocationService],
})
export class AllocationModule {}
