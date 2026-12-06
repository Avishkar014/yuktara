import { ApiProperty } from '@nestjs/swagger';
import { NotificationType } from '@prisma/client';

/** Notification shown to a user. */
export class NotificationResponseDto {
  @ApiProperty({ format: 'uuid', example: 'd3b4c5d6-e7f8-4a9b-8c0d-2e3f4a5b6c7d' })
  id: string;

  @ApiProperty({ enum: NotificationType, enumName: 'NotificationType' })
  type: NotificationType;

  @ApiProperty({ example: 'Resource request approved' })
  title: string;

  @ApiProperty({ example: 'Your resource request has been approved.' })
  message: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: 'b1f4d1a2-6f1a-4b1f-9b6c-2d9f0a4d5e6f',
    description: 'Related resource request UUID; null when not applicable',
  })
  resourceRequestId: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: 'e4f5a6b7-c8d9-4e0f-9a1b-2c3d4e5f6a7b',
    description: 'Related approval-history UUID; null when not applicable',
  })
  approvalHistoryId: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: 'f5a6b7c8-d9e0-4f1a-8b2c-3d4e5f6a7b8c',
    description: 'Related allocation-history UUID; null when not applicable',
  })
  allocationHistoryId: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Related certification reimbursement UUID; null when not applicable',
  })
  certificationReimbursementId: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Related learning recommendation UUID; null when not applicable',
  })
  learningRecommendationId: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-05T10:15:30.000Z',
    description: 'Time the notification was marked read; null while unread',
  })
  readAt: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-05T09:15:30.000Z' })
  createdAt: string;
}

/** Paginated notification list. */
export class NotificationListResponseDto {
  @ApiProperty({ type: [NotificationResponseDto] })
  data: NotificationResponseDto[];

  @ApiProperty({ example: 1, minimum: 1 })
  page: number;

  @ApiProperty({ example: 20, minimum: 1, maximum: 100 })
  limit: number;

  @ApiProperty({ example: 6 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

/** Unread notification count. */
export class NotificationUnreadCountResponseDto {
  @ApiProperty({ example: 3 })
  count: number;
}

/** Result of marking all notifications read. */
export class NotificationMarkAllReadResponseDto {
  @ApiProperty({ example: 3, description: 'Number of notifications updated' })
  updated: number;
}

/** Read state returned after marking one notification read. */
export class NotificationMarkReadResponseDto {
  @ApiProperty({ format: 'uuid', example: 'd3b4c5d6-e7f8-4a9b-8c0d-2e3f4a5b6c7d' })
  id: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-05T10:15:30.000Z',
    description: 'Time the notification was marked read; null if it was already read',
  })
  readAt: string | null;
}
