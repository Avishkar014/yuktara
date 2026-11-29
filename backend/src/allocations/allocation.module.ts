import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AllocationService } from './allocation.service';
import { AllocationController } from './allocation.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AllocationController],
  providers: [AllocationService],
  exports: [AllocationService],
})
export class AllocationModule {}