import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { FailedLoginThrottleService } from './failed-login-throttle.service';

@Injectable()
export class FailedLoginThrottleGuard implements CanActivate {
  constructor(
    private readonly failedLoginThrottle: FailedLoginThrottleService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const email =
      typeof request.body?.email === 'string' ? request.body.email : '';
    const ipAddress = request.ip || request.socket?.remoteAddress || 'unknown';
    const retryAfter = this.failedLoginThrottle.getRetryAfterSeconds(
      email,
      ipAddress,
    );

    if (retryAfter > 0) {
      response.setHeader('Retry-After', retryAfter);
      throw new HttpException(
        'Too many authentication attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
