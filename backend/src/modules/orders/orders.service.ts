import { paged, pagination } from '../../shared/paging';
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { ManageOrderDishesDto } from './dto/manage-order-dishes.dto';
import { ShareOrderDto } from './dto/share-order.dto';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
  ) { }

  async create(createOrderDto: CreateOrderDto, userId: string) {
    return this.prisma.order.create({
      data: {
        ...createOrderDto,
        creatorId: userId,
      },
      include: {
        dishes: true,
        creator: {
          select: { id: true, username: true, email: true },
        },
      },
    });
  }

  async findAll(userId: string, pageInput?: string, limitInput?: string) {
    const { page, limit, skip } = pagination(pageInput, limitInput);
    const where = { OR: [{ creatorId: userId }, { collaborators: { some: { userId } } }] };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({ where, skip, take: limit, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { creator: { select: { id: true, username: true } }, _count: { select: { dishes: true, collaborators: true } } } }),
      this.prisma.order.count({ where }),
    ]);
    return paged(items.map(item => ({ ...item, isOwner: item.creatorId === userId, dishCount: item._count.dishes, collaboratorCount: item._count.collaborators })), total, page, limit);
  }

  async findOne(id: string, userId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        dishes: true,
        creator: {
          select: { id: true, username: true, email: true },
        },
        collaborators: {
          include: {
            user: {
              select: { id: true, username: true, email: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // 检查权限：创建者或协作者才能查看
    const canAccess = order.creatorId === userId ||
      order.collaborators.some(collab => collab.userId === userId);

    if (!canAccess) {
      throw new ForbiddenException('You do not have permission to access this order');
    }

    return order;
  }

  async update(id: string, updateOrderDto: UpdateOrderDto, userId: string) {
    const order = await this.findOne(id, userId);

    // 检查编辑权限：只有创建者或有 EDIT 权限的协作者才能编辑
    const canEdit = order.creatorId === userId ||
      order.collaborators.some(collab =>
        collab.userId === userId && collab.permission === 'EDIT'
      );

    if (!canEdit) {
      throw new ForbiddenException('You do not have permission to edit this order');
    }

    return this.prisma.order.update({
      where: { id },
      data: updateOrderDto,
      include: {
        dishes: true,
        creator: {
          select: { id: true, username: true, email: true },
        },
      },
    });
  }

  async remove(id: string, userId: string) {
    const order = await this.findOne(id, userId);

    // 只有创建者才能删除订单
    if (order.creatorId !== userId) {
      throw new ForbiddenException('Only the creator can delete this order');
    }

    await this.prisma.order.delete({
      where: { id },
    });

    return { message: 'Order deleted successfully' };
  }

  async manageDishes(id: string, manageDto: ManageOrderDishesDto, userId: string) {
    const order = await this.findOne(id, userId);

    // 检查编辑权限
    const canEdit = order.creatorId === userId ||
      order.collaborators.some(collab =>
        collab.userId === userId && collab.permission === 'EDIT'
      );

    if (!canEdit) {
      throw new ForbiddenException('You do not have permission to edit this order');
    }

    const add = [...new Set(manageDto.add ?? [])];
    const remove = [...new Set(manageDto.remove ?? [])].filter(dishId => !add.includes(dishId));
    if (add.length && await this.prisma.dish.count({ where: { id: { in: add }, ownerId: userId } }) !== add.length) {
      throw new ForbiddenException('只能加入自己的菜品');
    }
    const updateData = { dishes: { connect: add.map(dishId => ({ id: dishId })), disconnect: remove.map(dishId => ({ id: dishId })) } };

    return this.prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        dishes: true,
        creator: {
          select: { id: true, username: true, email: true },
        },
      },
    });
  }

  async shareOrder(id: string, shareDto: ShareOrderDto, userId: string) {
    const order = await this.findOne(id, userId);

    // 只有创建者才能分享订单
    if (order.creatorId !== userId) {
      throw new ForbiddenException('Only the creator can share this order');
    }

    // 查找目标用户
    const targetUser = await this.prisma.user.findUnique({
      where: { email: shareDto.targetUserEmail },
    });

    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    if (targetUser.id === userId) throw new ForbiddenException('不能分享给自己');
    await this.prisma.$transaction(async tx => {
      await tx.orderCollaborator.upsert({
        where: { orderId_userId: { orderId: id, userId: targetUser.id } },
        create: { orderId: id, userId: targetUser.id, permission: shareDto.permission ?? 'VIEW' },
        update: { permission: shareDto.permission ?? 'VIEW' },
      });
      await tx.notification.create({ data: {
        userId: targetUser.id, relatedEntityId: id, type: 'ORDER_SHARED', message: order.creator.username + ' 与你分享了一个点单',
      } });
    });
    return { message: '分享成功' };
  }
}
