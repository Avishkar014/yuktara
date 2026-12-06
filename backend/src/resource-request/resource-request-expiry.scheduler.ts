import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  getResourceRequestExpirySweepEnabled,
  getResourceRequestExpirySweepIntervalMs,
} from '../common/runtime-config';
import { ResourceRequestService } from './resource-request.service';

@Injectable()
export class ResourceRequestExpiryScheduler
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(
    ResourceRequestExpiryScheduler.name,
  );
  private timer?: NodeJS.Timeout;
  private sweepInProgress = false;

  constructor(private readonly resourceRequestService: ResourceRequestService) {}

  onModuleInit() {
    if (!getResourceRequestExpirySweepEnabled()) return;
    const intervalMs = getResourceRequestExpirySweepIntervalMs();
    this.timer = setInterval(() => void this.runSafely(), intervalMs);
    this.timer.unref?.();
    this.logger.log(
      `Resource-request expiry sweep scheduled every ${intervalMs} ms.`,
    );
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async runSafely() {
    if (this.sweepInProgress) return;
    this.sweepInProgress = true;
    try {
      const result = await this.resourceRequestService.expireOverdueRequests();
      if (result.expiredCount > 0) {
        this.logger.log(
          `Expired ${result.expiredCount} overdue resource request(s).`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Resource-request expiry sweep failed.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.sweepInProgress = false;
    }
  }
}
