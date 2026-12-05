import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { NotificationsService } from './notifications.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  NotificationListResponseDto,
  NotificationMarkAllReadResponseDto,
  NotificationMarkReadResponseDto,
  NotificationUnreadCountResponseDto,
} from './notification-response.dto';

@ApiTags('Notifications')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications for the current user (paginated)' })
  @ApiQuery({ name: 'unreadOnly', required: false, description: 'Set to "true" for unread only' })
  @ApiQuery({ name: 'page', required: false, schema: { type: 'integer', minimum: 1, default: 1 } })
  @ApiQuery({ name: 'limit', required: false, schema: { type: 'integer', minimum: 1, default: 20 } })
  @ApiResponse({
    status: 200,
    description: 'Paginated notifications.',
    type: NotificationListResponseDto,
  })
  @ApiErrorResponses([401])
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
  ) {
    return this.notificationsService.listForUser(
      user.id,
      page,
      limit,
      unreadOnly === 'true',
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Unread notification count for the current user' })
  @ApiResponse({
    status: 200,
    description: 'Unread count.',
    type: NotificationUnreadCountResponseDto,
  })
  @ApiErrorResponses([401])
  async unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.getUnreadCount(user.id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications read' })
  @ApiResponse({
    status: 200,
    description: 'Number of notifications marked read.',
    type: NotificationMarkAllReadResponseDto,
  })
  @ApiErrorResponses([401])
  async markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markAllRead(user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a single notification read' })
  @ApiUuidParam('id', 'Notification UUID')
  @ApiResponse({
    status: 200,
    description: 'The notification read state.',
    type: NotificationMarkReadResponseDto,
  })
  @ApiErrorResponses([401, 404])
  async markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markRead(user.id, id);
  }
}
