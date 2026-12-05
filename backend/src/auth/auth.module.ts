import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PermissionsGuard } from './permissions.guard';
import { FailedLoginThrottleGuard } from './failed-login-throttle.guard';
import {
  DEFAULT_FAILED_LOGIN_THROTTLE_OPTIONS,
  FAILED_LOGIN_THROTTLE_OPTIONS,
  FailedLoginThrottleService,
} from './failed-login-throttle.service';
import { AUTH_THROTTLERS } from './throttler.config';

@Global()
@Module({
  imports: [
    PrismaModule,
    JwtModule.register({}),
    ThrottlerModule.forRoot(AUTH_THROTTLERS),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    FailedLoginThrottleService,
    FailedLoginThrottleGuard,
    {
      provide: FAILED_LOGIN_THROTTLE_OPTIONS,
      useValue: DEFAULT_FAILED_LOGIN_THROTTLE_OPTIONS,
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
