import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';
import { SkillGapService } from './skill-gap.service';

@Module({
  imports: [PrismaModule],
  controllers: [LearningController],
  providers: [LearningService, SkillGapService],
  exports: [LearningService, SkillGapService],
})
export class LearningModule {}
