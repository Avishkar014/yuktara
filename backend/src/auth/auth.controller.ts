import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  SkipThrottle,
  ThrottlerGuard,
} from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './login.dto';
import { Public } from './public.decorator';
import { CurrentUser } from './current-user.decorator';
import { AuthenticatedUser } from './auth.types';
import { getRequestContext } from '../common/request-context';
import { FailedLoginThrottleGuard } from './failed-login-throttle.guard';
import { FailedLoginThrottleService } from './failed-login-throttle.service';
import {
  LOGIN_THROTTLER_NAME,
  REFRESH_THROTTLER_NAME,
} from './throttler.config';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiErrorResponses,
} from '../swagger/api-docs.helpers';
import {
  BEARER_AUTH_SCHEME,
  REFRESH_COOKIE_SCHEME,
} from '../swagger/openapi.config';
import {
  AuthSessionResponseDto,
  AuthenticatedUserResponseDto,
} from './auth-response.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly failedLoginThrottle: FailedLoginThrottleService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard, FailedLoginThrottleGuard)
  @SkipThrottle({ [REFRESH_THROTTLER_NAME]: true })
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Log in with email and password',
    description:
      'Public endpoint, rate-limited with progressive throttling on repeated ' +
      'failures. Responses never reveal whether an account exists. On success an ' +
      'access token is returned in the body and a rotating refresh token is set as ' +
      'an HTTP-only cookie scoped to /api/auth.',
  })
  @ApiBody({ type: LoginDto })
  @ApiCookieAuth(REFRESH_COOKIE_SCHEME)
  @ApiResponse({
    status: 200,
    description: 'Authenticated. Returns accessToken and user; sets refresh cookie.',
    type: AuthSessionResponseDto,
  })
  @ApiErrorResponses([400, 401, 429])
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const ipAddress = request.ip || request.socket?.remoteAddress || 'unknown';

    try {
      const result = await this.authService.login(dto, getRequestContext());
      this.failedLoginThrottle.recordSuccess(dto.email, ipAddress);
      this.setRefreshCookie(response, result.refreshToken);
      return { accessToken: result.accessToken, user: result.user };
    } catch (error) {
      const status =
        typeof (error as { getStatus?: () => number })?.getStatus === 'function'
          ? (error as { getStatus: () => number }).getStatus()
          : undefined;
      if (status === 401) {
        this.failedLoginThrottle.recordFailure(dto.email, ipAddress);
      }
      throw error;
    }
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ [LOGIN_THROTTLER_NAME]: true })
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rotate the refresh token and issue a new access token',
    description:
      'Public endpoint, rate-limited. Reads the HTTP-only refresh cookie, ' +
      'rotates it (old session invalidated), and returns a new access token.',
  })
  @ApiCookieAuth(REFRESH_COOKIE_SCHEME)
  @ApiResponse({
    status: 200,
    description: 'Refreshed. Returns new accessToken and user; sets rotated refresh cookie.',
    type: AuthSessionResponseDto,
  })
  @ApiErrorResponses([401, 429])
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.refresh(
      this.readRefreshCookie(request),
      getRequestContext(),
    );
    this.setRefreshCookie(response, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Log out and invalidate the refresh session',
    description: 'Reads the HTTP-only refresh cookie and clears it.',
  })
  @ApiCookieAuth(REFRESH_COOKIE_SCHEME)
  @ApiResponse({ status: 204, description: 'Logged out; refresh cookie cleared.' })
  @ApiErrorResponses([401])
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(
      this.readRefreshCookie(request),
      getRequestContext(),
    );
    response.clearCookie(this.cookieName(), this.cookieOptions());
  }

  @Get('me')
  @ApiBearerAuth(BEARER_AUTH_SCHEME)
  @ApiOperation({ summary: 'Get the current authenticated principal' })
  @ApiResponse({
    status: 200,
    description: 'The authenticated user, roles, and permissions.',
    type: AuthenticatedUserResponseDto,
  })
  @ApiErrorResponses([401])
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  private readRefreshCookie(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string> | undefined;
    return cookies?.[this.cookieName()];
  }

  private setRefreshCookie(response: Response, token: string) {
    response.cookie(this.cookieName(), token, this.cookieOptions());
  }

  private cookieName() {
    return process.env.REFRESH_COOKIE_NAME || 'yuktara_refresh';
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'lax' as const,
      path: '/api/auth',
      maxAge: Number(process.env.JWT_REFRESH_TTL_DAYS || 7) * 86400000,
    };
  }
}
