import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateNotificationDto } from './dto/create-notification.dto';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) { }

  async create(createNotificationDto: CreateNotificationDto) {
    const { payload, ...data } = createNotificationDto;
    return this.prisma.notification.create({
      data: {
        ...data,
        relatedEntityId: createNotificationDto.relatedEntityId || (payload && payload.orderId), // Fallback map if needed, but better to be explicit
      },
    });
  }

  async findAll(userId: string, unreadOnly?: boolean) {
    const where: any = { userId };

    if (unreadOnly) {
      where.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        take: 100,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
        },
      }),
    ]);

    return {
      data: notifications,
      meta: {
        totalItems: notifications.length,
        unreadCount,
      },
    };
  }

  async markAsRead(id: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        id,
        userId, // 确保只能标记自己的通知
      },
      data: {
        isRead: true,
      },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return {
      message: 'All notifications marked as read',
      updatedCount: result.count,
    };
  }

  async createOrderShareNotification(orderId: string, targetUserId: string, senderUsername: string) {
    return this.create({
      userId: targetUserId,
      type: 'ORDER_SHARED',
      message: `${senderUsername} 与你分享了一个点单`,
      relatedEntityId: orderId,
    });
  }
}
