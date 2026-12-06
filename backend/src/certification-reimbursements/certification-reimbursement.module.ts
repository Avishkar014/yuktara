import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CertificationReimbursementController } from './certification-reimbursement.controller';
import { CertificationReimbursementService } from './certification-reimbursement.service';

@Module({
  imports: [PrismaModule],
  controllers: [CertificationReimbursementController],
  providers: [CertificationReimbursementService],
  exports: [CertificationReimbursementService],
})
export class CertificationReimbursementModule {}
