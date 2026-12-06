import { Module } from '@nestjs/common';
import { ResourceRequestService } from './resource-request.service';
import { ResourceRequestController } from './resource-request.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ResourceRequestFulfillmentService } from './resource-request-fulfillment.service';
import { ResourceRequestExpiryScheduler } from './resource-request-expiry.scheduler';

@Module({
  imports: [PrismaModule],
  controllers: [ResourceRequestController],
  providers: [
    ResourceRequestService,
    ResourceRequestFulfillmentService,
    ResourceRequestExpiryScheduler,
  ],
  exports: [ResourceRequestService, ResourceRequestFulfillmentService],
})
export class ResourceRequestModule {}
