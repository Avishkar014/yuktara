jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const prisma: any = {
    notification: {
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  let service: NotificationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((queries: unknown[]) => Promise.all(queries));
    service = new NotificationsService(prisma);
  });

  it('returns only the authenticated user’s paginated notifications', async () => {
    prisma.notification.findMany.mockResolvedValue([]);
    prisma.notification.count.mockResolvedValue(0);
    await expect(service.listForUser('user-1', 2, 10)).resolves.toMatchObject({
      data: [],
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
    expect(prisma.notification.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user-1' },
      skip: 10,
      take: 10,
    }));
  });

  it('does not disclose whether another user owns a notification', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 0 });
    prisma.notification.findFirst.mockResolvedValue(null);
    await expect(service.markRead('user-1', 'private-id')).rejects.toThrow(
      'Notification not found',
    );
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'private-id', userId: 'user-1', readAt: null },
    }));
  });

  it('marks only unread notifications belonging to the authenticated user as read', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 3 });
    await expect(service.markAllRead('user-1')).resolves.toEqual({ updated: 3 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});
