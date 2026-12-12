import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CustomLoggerService } from '../../shared/logger/logger.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { CreateHistoryDto } from './dto/create-history.dto';

@Injectable()
export class DishesService {
  constructor(
    private prisma: PrismaService,
    private logger: CustomLoggerService,
  ) {}

  private checkImage(url: string | null | undefined, userId: string) {
    if (url && !url.startsWith('/api/v1/uploads/image/' + userId + '/')) throw new ForbiddenException('只能使用自己上传的图片');
  }

  private methodFields(dto: UpdateDishDto, previousName = '默认做法', previousMethods: unknown = []) {
    const defaultMethodName = dto.defaultMethodName?.trim();
    const alternativeMethods = dto.alternativeMethods?.map(method => ({
      name: method.name.trim(),
      ingredients: method.ingredients.map(({ name, quantity }) => ({ name: name.trim(), quantity: quantity.trim() })),
      steps: method.steps.map(step => step.trim()),
    }));
    if (defaultMethodName !== undefined || alternativeMethods !== undefined) {
      const methods = alternativeMethods ?? previousMethods as Array<{ name: string }>;
      const names = [defaultMethodName ?? previousName, ...methods.map(method => method.name)];
      if (new Set(names.map(name => name.normalize('NFKC').trim().toLowerCase())).size !== names.length) {
        throw new BadRequestException('每套做法的名称不能相同');
      }
    }
    return { defaultMethodName, alternativeMethods };
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - 创建菜品
  async create(createDishDto: CreateDishDto, userId: string) {
    this.checkImage(createDishDto.coverImageUrl, userId);
    this.logger.logOperation('CREATE_DISH', userId, { name: createDishDto.name });

    const dish = await this.prisma.dish.create({
      data: {
        ...createDishDto,
        ...this.methodFields(createDishDto),
        ownerId: userId,
      },
    });

    this.logger.logDatabase('CREATE', 'Dish', dish.id, { name: dish.name, ownerId: userId });

    return dish;
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - 获取菜品列表（分页和搜索）
  async findAll(
    userId: string,
    page: number = 1,
    limit: number = 10,
    search?: string,
  ) {
    const skip = (page - 1) * limit;
    const where = {
      ownerId: userId,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { description: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [dishes, totalItems] = await Promise.all([
      this.prisma.dish.findMany({
        where,
        skip,
        take: limit,
        include: {
          histories: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              coverImageUrl: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.dish.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: dishes.map((dish) => ({
        ...dish,
        latestHistory: dish.histories[0] || null,
        histories: undefined,
      })),
      meta: {
        totalItems,
        itemCount: dishes.length,
        itemsPerPage: limit,
        totalPages,
        currentPage: page,
      },
    };
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - 获取菜品详情
  async findOne(id: string, userId: string) {
    const dish = await this.prisma.dish.findUnique({
      where: { id },
      include: {
        histories: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!dish) {
      throw new NotFoundException('菜品不存在');
    }

    if (dish.ownerId !== userId) {
      const access = await this.prisma.dish.count({ where: { id: dish.id, OR: [
        { menus: { some: { OR: [{ ownerId: userId }, { collaborators: { some: { userId } } }] } } },
        { orders: { some: { OR: [{ creatorId: userId }, { collaborators: { some: { userId } } }] } } },
      ] } });
      if (!access) throw new ForbiddenException('无权访问此菜品');
    }

    return dish;
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - 更新菜品（权限校验）
  async update(id: string, updateDishDto: UpdateDishDto, userId: string) {
    const dish = await this.prisma.dish.findUnique({
      where: { id },
    });

    if (!dish) {
      throw new NotFoundException('菜品不存在');
    }

    if (dish.ownerId !== userId) {
      throw new ForbiddenException('只有菜品创建者可以修改');
    }

    this.checkImage(updateDishDto.coverImageUrl, userId);
    return this.prisma.dish.update({
      where: { id },
      data: { ...updateDishDto, ...this.methodFields(updateDishDto, dish.defaultMethodName, dish.alternativeMethods) },
    });
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - 删除菜品（权限校验）
  async remove(id: string, userId: string) {
    const dish = await this.prisma.dish.findUnique({
      where: { id },
    });

    if (!dish) {
      this.logger.warn(`Dish not found for deletion: ${id}`, 'DishesService');
      throw new NotFoundException('菜品不存在');
    }

    if (dish.ownerId !== userId) {
      this.logger.warn(`Unauthorized dish deletion attempt: ${id} by user ${userId}`, 'DishesService');
      throw new ForbiddenException('只有菜品创建者可以删除');
    }

    this.logger.logOperation('DELETE_DISH', userId, { dishId: id, dishName: dish.name });

    await this.prisma.dish.delete({
      where: { id },
    });

    this.logger.logDatabase('DELETE', 'Dish', id, { name: dish.name, ownerId: userId });

    return { message: '菜品删除成功' };
  }

  // TODO: Task 1.2 - MakingHistory 功能集成 - 添加制作历史
  async addHistory(
    dishId: string,
    userId: string,
    createHistoryDto: CreateHistoryDto,
  ) {
    // 检查菜品是否存在以及用户是否有权访问
    const dish = await this.prisma.dish.findUnique({
      where: { id: dishId },
    });

    if (!dish) {
      throw new NotFoundException('菜品不存在');
    }

    // 用户可以为自己能访问的菜品添加制作历史
    // TODO: 这里需要检查用户是否有权访问此菜品（所有者或通过共享菜单）
    if (dish.ownerId !== userId) {
      // 暂时只允许所有者添加历史
      throw new ForbiddenException('无权为此菜品添加制作历史');
    }

    this.checkImage(createHistoryDto.coverImageUrl, userId);
    return this.prisma.makingHistory.create({
      data: {
        ...createHistoryDto,
        dishId,
        userId,
      },
    });
  }

  // TODO: Task 1.2 - MakingHistory 功能集成 - 获取制作历史
  async getHistories(dishId: string, userId: string) {
    // 检查菜品是否存在以及用户是否有权访问
    const dish = await this.prisma.dish.findUnique({
      where: { id: dishId },
    });

    if (!dish) {
      throw new NotFoundException('菜品不存在');
    }

    if (dish.ownerId !== userId) {
      const access = await this.prisma.dish.count({ where: { id: dish.id, OR: [
        { menus: { some: { OR: [{ ownerId: userId }, { collaborators: { some: { userId } } }] } } },
        { orders: { some: { OR: [{ creatorId: userId }, { collaborators: { some: { userId } } }] } } },
      ] } });
      if (!access) throw new ForbiddenException('无权访问此菜品');
    }

    return this.prisma.makingHistory.findMany({
      where: { dishId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
