import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AllocationService } from './allocation.service';
import { AllocationController } from './allocation.controller';
import { MatchingService } from './matching.service';

@Module({
  imports: [PrismaModule],
  controllers: [AllocationController],
  providers: [AllocationService, MatchingService],
  exports: [AllocationService],
})
export class AllocationModule {}
