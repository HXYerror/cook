import { JwtService } from '@nestjs/jwt';
import { paged, pagination } from '../../shared/paging';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CreateMenuDto } from './dto/create-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { UpdateMenuDishesDto } from './dto/update-menu-dishes.dto';
import { ShareMenuDto } from './dto/share-menu.dto';

@Injectable()
export class MenusService {
  constructor(private prisma: PrismaService, private readonly jwt: JwtService) {}

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 创建菜单
  async create(createMenuDto: CreateMenuDto, userId: string) {
    return this.prisma.menu.create({
      data: {
        ...createMenuDto,
        ownerId: userId,
      },
    });
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 获取用户菜单列表
  async findAll(userId: string, pageInput?: string, limitInput?: string) {
    const { page, limit, skip } = pagination(pageInput, limitInput);
    const where = { OR: [{ ownerId: userId }, { collaborators: { some: { userId } } }] };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.menu.findMany({ where, skip, take: limit, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { owner: { select: { id: true, username: true } }, _count: { select: { dishes: true, collaborators: true } } } }),
      this.prisma.menu.count({ where }),
    ]);
    return paged(items.map(item => ({ ...item, isOwner: item.ownerId === userId, dishCount: item._count.dishes, collaboratorCount: item._count.collaborators })), total, page, limit);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 获取菜单详情
  async findOne(id: string, userId: string) {
    const menu = await this.prisma.menu.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            username: true,
          },
        },
        dishes: {
          select: {
            id: true,
            name: true,
            description: true,
            coverImageUrl: true,
            ingredients: true,
            steps: true,
            defaultMethodName: true,
            alternativeMethods: true,
          },
        },
        collaborators: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
              },
            },
          },
        },
      },
    });

    if (!menu) {
      throw new NotFoundException('菜单不存在');
    }

    // 检查权限：用户必须是所有者或协作者
    const isOwner = menu.ownerId === userId;
    const isCollaborator = menu.collaborators.some(
      (collab) => collab.userId === userId,
    );

    if (!isOwner && !isCollaborator) {
      throw new ForbiddenException('无权访问此菜单');
    }

    return menu;
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 更新菜单
  async update(id: string, updateMenuDto: UpdateMenuDto, userId: string) {
    const menu = await this.prisma.menu.findUnique({
      where: { id },
      include: {
        collaborators: {
          where: { userId },
        },
      },
    });

    if (!menu) {
      throw new NotFoundException('菜单不存在');
    }

    // 检查权限：必须是所有者或有EDIT权限的协作者
    const isOwner = menu.ownerId === userId;
    const hasEditPermission = menu.collaborators.some(
      (collab) => collab.permission === 'EDIT',
    );

    if (!isOwner && !hasEditPermission) {
      throw new ForbiddenException('无权修改此菜单');
    }

    return this.prisma.menu.update({
      where: { id },
      data: updateMenuDto,
    });
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 删除菜单
  async remove(id: string, userId: string) {
    const menu = await this.prisma.menu.findUnique({
      where: { id },
    });

    if (!menu) {
      throw new NotFoundException('菜单不存在');
    }

    if (menu.ownerId !== userId) {
      throw new ForbiddenException('只有菜单创建者可以删除');
    }

    await this.prisma.menu.delete({
      where: { id },
    });

    return { message: '菜单删除成功' };
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - 管理菜单中的菜品
  async updateDishes(
    menuId: string,
    updateDishesDto: UpdateMenuDishesDto,
    userId: string,
  ) {
    const menu = await this.prisma.menu.findUnique({
      where: { id: menuId },
      include: {
        collaborators: {
          where: { userId },
        },
      },
    });

    if (!menu) {
      throw new NotFoundException('菜单不存在');
    }

    // 检查权限：必须是所有者或有EDIT权限的协作者
    const isOwner = menu.ownerId === userId;
    const hasEditPermission = menu.collaborators.some(
      (collab) => collab.permission === 'EDIT',
    );

    if (!isOwner && !hasEditPermission) {
      throw new ForbiddenException('无权修改此菜单');
    }

    const { add = [], remove = [] } = updateDishesDto;

    // 验证要添加的菜品是否存在且用户有权访问
    if (add.length > 0) {
      // 先检查菜品是否存在
      const allDishes = await this.prisma.dish.findMany({
        where: {
          id: { in: add },
        },
        select: { id: true, ownerId: true, name: true },
      });

      if (allDishes.length !== add.length) {
        const foundIds = allDishes.map(d => d.id);
        const missingIds = add.filter(id => !foundIds.includes(id));
        throw new NotFoundException(`菜品不存在: ${missingIds.join(', ')}`);
      }

      // 检查用户权限
      const dishesToAdd = await this.prisma.dish.findMany({
        where: {
          id: { in: add },
          ownerId: userId, // 暂时只允许添加自己的菜品
        },
      });

      if (dishesToAdd.length !== add.length) {
        const unauthorizedDishes = allDishes.filter(d => d.ownerId !== userId);
        throw new NotFoundException(`无权访问菜品: ${unauthorizedDishes.map(d => `${d.name}(${d.id})`).join(', ')}`);
      }
    }

    // 验证要移除的菜品是否在菜单中
    if (remove.length > 0) {
      const currentMenu = await this.prisma.menu.findUnique({
        where: { id: menuId },
        include: {
          dishes: {
            select: { id: true },
          },
        },
      });

      const currentDishIds = currentMenu.dishes.map((dish) => dish.id);
      const invalidRemoves = remove.filter(
        (dishId) => !currentDishIds.includes(dishId),
      );

      if (invalidRemoves.length > 0) {
        throw new NotFoundException(
          `部分菜品不在菜单中: ${invalidRemoves.join(', ')}`,
        );
      }
    }

    // 更新菜单中的菜品
    const updateData: any = {};

    if (add.length > 0 || remove.length > 0) {
      updateData.dishes = {};

      if (add.length > 0) {
        updateData.dishes.connect = add.map((dishId) => ({ id: dishId }));
      }

      if (remove.length > 0) {
        updateData.dishes.disconnect = remove.map((dishId) => ({ id: dishId }));
      }
    }

    // 如果没有任何更新操作，直接返回当前菜单信息
    if (add.length === 0 && remove.length === 0) {
      const currentMenu = await this.prisma.menu.findUnique({
        where: { id: menuId },
        include: {
          _count: {
            select: { dishes: true },
          },
        },
      });

      return {
        message: 'No changes to make.',
        menuId,
        updatedDishCount: currentMenu._count.dishes,
      };
    }

    const updatedMenu = await this.prisma.menu.update({
      where: { id: menuId },
      data: updateData,
      include: {
        _count: {
          select: { dishes: true },
        },
      },
    });

    return {
      message: 'Menu updated successfully.',
      menuId,
      updatedDishCount: updatedMenu._count.dishes,
    };
  }

  // TODO: Task 2.2 - 菜单共享与权限 - 分享菜单
  async share(menuId: string, shareDto: ShareMenuDto, userId: string) {
    const menu = await this.prisma.menu.findUnique({
      where: { id: menuId },
    });

    if (!menu) {
      throw new NotFoundException('菜单不存在');
    }

    if (menu.ownerId !== userId) {
      throw new ForbiddenException('只有菜单创建者可以分享');
    }

    // 查找目标用户
    const targetUser = await this.prisma.user.findUnique({
      where: { email: shareDto.email },
    });

    if (!targetUser) {
      throw new NotFoundException('目标用户不存在');
    }

    if (targetUser.id === userId) {
      throw new ConflictException('不能分享给自己');
    }

    // 检查是否已经是协作者
    const existingCollaboration = await this.prisma.menuCollaborator.findUnique(
      {
        where: {
          menuId_userId: {
            menuId,
            userId: targetUser.id,
          },
        },
      },
    );

    if (existingCollaboration) {
      // 更新权限
      const updatedCollaboration = await this.prisma.menuCollaborator.update({
        where: {
          menuId_userId: {
            menuId,
            userId: targetUser.id,
          },
        },
        data: {
          permission: shareDto.permission,
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
            },
          },
        },
      });

      return {
        user: updatedCollaboration.user,
        permission: updatedCollaboration.permission,
      };
    } else {
      // 创建新的协作关系
      const newCollaboration = await this.prisma.menuCollaborator.create({
        data: {
          menuId,
          userId: targetUser.id,
          permission: shareDto.permission,
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
            },
          },
        },
      });

      return {
        user: newCollaboration.user,
        permission: newCollaboration.permission,
      };
    }
  }

  // TODO: Task 2.2 - 菜单共享与权限 - 发送菜单
  async send(menuId: string, userId: string) {
    const menu = await this.findOne(menuId, userId);
    if (menu.owner.id !== userId) throw new ForbiddenException('只有所有者可以创建公开链接');
    const token = await this.jwt.signAsync({ purpose: 'public-menu', menuId }, { expiresIn: '7d', audience: 'cook-public-menu' });
    return { shareableLink: '/public-menu/' + token };
  }

  async readPublic(token: string) {
    let payload: { purpose: string; menuId: string };
    try { payload = await this.jwt.verifyAsync(token, { audience: 'cook-public-menu', algorithms: ['HS256'] }); }
    catch { throw new NotFoundException('链接无效或已过期'); }
    if (payload.purpose !== 'public-menu' || !payload.menuId) throw new NotFoundException();
    const menu = await this.prisma.menu.findUnique({ where: { id: payload.menuId }, select: { name: true, description: true,
      dishes: { select: { id: true, name: true, description: true, coverImageUrl: true, steps: true, ingredients: true, defaultMethodName: true, alternativeMethods: true } },
    } });
    if (!menu) throw new NotFoundException('菜谱不存在');
    return menu;
  }
}
