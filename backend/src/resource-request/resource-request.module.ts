import { Module } from '@nestjs/common';
import { ResourceRequestService } from './resource-request.service';
import { ResourceRequestController } from './resource-request.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ResourceRequestController],
  providers: [ResourceRequestService],
  exports: [ResourceRequestService],
})
export class ResourceRequestModule {}