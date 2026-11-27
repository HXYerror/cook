import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CustomLoggerService } from '../../shared/logger/logger.service';
import { ManageCalendarEntryDto } from './dto/manage-calendar-entry.dto';
import { ManageCalendarMarkDto } from './dto/manage-calendar-mark.dto';

export function calendarDate(input: string) {
  const date = new Date(input);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input) || Number.isNaN(+date) || date.toISOString().slice(0, 10) !== input) throw new BadRequestException('日期格式无效');
  return date;
}

@Injectable()
export class CalendarService {
  constructor(
    private prisma: PrismaService,
    private logger: CustomLoggerService,
  ) {}

  async shares(userId: string) {
    const person = { select: { id: true, username: true } } as const;
    const [given, received] = await this.prisma.$transaction([
      this.prisma.calendarShare.findMany({ where: { ownerId: userId }, select: { viewer: person } }),
      this.prisma.calendarShare.findMany({ where: { viewerId: userId }, select: { owner: person } }),
    ]);
    return { given: given.map(item => item.viewer), received: received.map(item => item.owner) };
  }

  async grant(ownerId: string, email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.id === ownerId) throw new BadRequestException('请输入其他已注册用户的邮箱');
    return this.prisma.calendarShare.upsert({ where: { ownerId_viewerId: { ownerId, viewerId: user.id } }, create: { ownerId, viewerId: user.id }, update: {} });
  }

  async revoke(ownerId: string, viewerId: string) {
    return this.prisma.calendarShare.deleteMany({ where: { ownerId, viewerId } });
  }

  async shared(ownerId: string, viewerId: string, startDate: string, endDate: string) {
    if (!await this.prisma.calendarShare.findUnique({ where: { ownerId_viewerId: { ownerId, viewerId } } })) throw new ForbiddenException('此日历未与你共享');
    return this.getCalendarData(ownerId, startDate, endDate);
  }

  async getCalendarData(userId: string, startDate?: string, endDate?: string) {
    // 如果没有提供日期范围，使用当前月份
    const now = new Date();
    const defaultStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const defaultEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const start = startDate ? calendarDate(startDate) : defaultStart;
    const end = endDate ? calendarDate(endDate) : defaultEnd;

    // 验证日期是否有效
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('日期格式无效');
    }

    if (end.getTime() - start.getTime() > 93 * 86400000) throw new BadRequestException('日期范围不能超过 94 天');
    if (start > end) {
      throw new BadRequestException('开始日期不能晚于结束日期');
    }

    // 获取日期范围内的日历条目（包括菜品和订单）
    const [entries, marks] = await Promise.all([
      this.prisma.calendarEntry.findMany({
        where: {
          userId,
          date: {
            gte: start,
            lte: end,
          },
        },
        include: {
          dish: {
            select: {
              id: true,
              name: true,
            },
          },
          order: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.calendarMark.findMany({
        where: {
          userId,
          date: {
            gte: start,
            lte: end,
          },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    // 按日期组织数据
    const calendar: Record<string, any> = {};

    // 初始化日期范围内的所有日期
    const currentDate = new Date(start);
    while (currentDate <= end) {
      const dateKey = currentDate.toISOString().split('T')[0];
      calendar[dateKey] = {
        dishes: [],
        orders: [],
        marks: [],
      };
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    // 填充菜品和订单数据
    entries.forEach((entry) => {
      const dateKey = entry.date.toISOString().split('T')[0];
      if (calendar[dateKey]) {
        if (entry.dish) {
          calendar[dateKey].dishes.push({
            id: entry.dish.id,
            name: entry.dish.name,
            entryId: entry.id,
          });
        }
        if (entry.order) {
          calendar[dateKey].orders.push({
            id: entry.order.id,
            name: entry.order.name,
            entryId: entry.id,
          });
        }
      }
    });

    // 填充标记数据
    marks.forEach((mark) => {
      const dateKey = mark.date.toISOString().split('T')[0];
      if (calendar[dateKey]) {
        calendar[dateKey].marks.push({
          id: mark.id,
          userId: mark.userId,
          emoji: mark.emoji,
        });
      }
    });

    return calendar;
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 管理日历条目
  async manageEntry(userId: string, manageDto: ManageCalendarEntryDto) {
    const { action, date, dishId, orderId, entryId } = manageDto;

    if (action === 'ADD') {
      if (!date || Boolean(dishId) === Boolean(orderId)) {
        throw new BadRequestException('添加条目时需要提供 date 和 dishId 或 orderId');
      }

      let createData: any = {
        date: calendarDate(date),
        userId,
      };

      if (dishId) {
        // 验证菜品是否存在且用户有权访问
        const dish = await this.prisma.dish.findUnique({
          where: { id: dishId },
        });

        if (!dish) {
          throw new NotFoundException('菜品不存在');
        }

        // 暂时只允许添加自己的菜品
        if (dish.ownerId !== userId) {
          throw new BadRequestException('只能添加自己的菜品到日历');
        }

        createData.dishId = dishId;
      }

      if (orderId) {
        // 验证订单是否存在且用户有权访问
        const order = await this.prisma.order.findUnique({
          where: { id: orderId },
          include: { collaborators: { where: { userId } } },
        });

        if (!order) {
          throw new NotFoundException('订单不存在');
        }

        // 暂时只允许添加自己的订单
        if (order.creatorId !== userId && !order.collaborators.length) {
          throw new BadRequestException('只能添加自己的订单到日历');
        }

        createData.orderId = orderId;
      }

      await this.prisma.calendarEntry.create({
        data: createData,
      });

      const entryDate = new Date(date);
      const dateKey = entryDate.toISOString().split('T')[0];

      // 获取当天所有的条目
      const allEntries = await this.prisma.calendarEntry.findMany({
        where: {
          userId,
          date: entryDate,
        },
        include: {
          dish: {
            select: {
              id: true,
              name: true,
            },
          },
          order: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      // 获取当天的标记
      const marks = await this.prisma.calendarMark.findMany({
        where: {
          userId,
          date: entryDate,
        },
      });

      return {
        date: dateKey,
        dishes: allEntries
          .filter((e) => e.dish)
          .map((e) => ({
            id: e.dish.id,
            name: e.dish.name,
            entryId: e.id,
          })),
        orders: allEntries
          .filter((e) => e.order)
          .map((e) => ({
            id: e.order.id,
            name: e.order.name,
            entryId: e.id,
          })),
        marks: marks.map((m) => ({
          id: m.id,
          userId: m.userId,
          emoji: m.emoji,
        })),
      };
    } else if (action === 'REMOVE') {
      if (!entryId) {
        throw new BadRequestException('移除条目时需要提供 entryId');
      }

      const entry = await this.prisma.calendarEntry.findUnique({
        where: { id: entryId },
      });

      if (!entry) {
        throw new NotFoundException('日历条目不存在');
      }

      if (entry.userId !== userId) {
        throw new BadRequestException('只能移除自己的日历条目');
      }

      // 使用事务来确保删除操作的原子性
      try {
        await this.prisma.$transaction(async (prisma) => {
          // 先检查条目是否存在并获取详细信息
          const existingEntry = await prisma.calendarEntry.findUnique({
            where: { id: entryId },
            include: {
              dish: true,
              user: true,
            },
          });

          if (!existingEntry) {
            throw new NotFoundException('日历条目不存在');
          }

          // 执行删除操作
          await prisma.calendarEntry.delete({
            where: { id: entryId },
          });
        });

        this.logger.log(`成功删除日历条目 ${entryId}`, 'CalendarService');
      } catch (error) {
        this.logger.error(`删除日历条目失败: ${error.message}`, error.stack, 'CalendarService');
        if (error instanceof NotFoundException) {
          throw error;
        }
        throw new BadRequestException(`删除日历条目失败: ${error.message}`);
      }

      // 返回删除后当天的完整数据
      const dateKey = entry.date.toISOString().split('T')[0];

      // 获取当天剩余的条目
      const remainingEntries = await this.prisma.calendarEntry.findMany({
        where: {
          userId,
          date: entry.date,
        },
        include: {
          dish: {
            select: {
              id: true,
              name: true,
            },
          },
          order: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      // 获取当天的标记
      const marks = await this.prisma.calendarMark.findMany({
        where: {
          userId,
          date: entry.date,
        },
      });

      return {
        date: dateKey,
        dishes: remainingEntries
          .filter((e) => e.dish)
          .map((e) => ({
            id: e.dish.id,
            name: e.dish.name,
            entryId: e.id,
          })),
        orders: remainingEntries
          .filter((e) => e.order)
          .map((e) => ({
            id: e.order.id,
            name: e.order.name,
            entryId: e.id,
          })),
        marks: marks.map((m) => ({
          id: m.id,
          userId: m.userId,
          emoji: m.emoji,
        })),
      };
    } else {
      throw new BadRequestException('无效的操作类型');
    }
  }

  // TODO: Task 3.2 - 共享与标记功能 - 管理日历标记
  async manageMark(userId: string, manageMarkDto: ManageCalendarMarkDto) {
    const { date, emoji } = manageMarkDto;
    const markDate = new Date(date);

    // 使用 upsert 来创建或更新标记
    const mark = await this.prisma.calendarMark.upsert({
      where: {
        userId_date: {
          userId,
          date: markDate,
        },
      },
      update: {
        emoji,
      },
      create: {
        userId,
        date: markDate,
        emoji,
      },
    });

    return {
      id: mark.id,
      date: mark.date.toISOString().split('T')[0],
      userId: mark.userId,
      emoji: mark.emoji,
    };
  }

  // TODO: Task 3.2 - 共享与标记功能 - 删除日历标记
  async removeMark(userId: string, markId: string) {
    const mark = await this.prisma.calendarMark.findUnique({
      where: { id: markId },
    });

    if (!mark) {
      throw new NotFoundException('标记不存在');
    }

    if (mark.userId !== userId) {
      throw new BadRequestException('只能删除自己的标记');
    }

    await this.prisma.calendarMark.delete({
      where: { id: markId },
    });

    return { message: '标记删除成功' };
  }

  // TODO: Task 5.3 - 订单与日历关联 - 添加订单到日历
  async addOrderToDate(userId: string, orderId: string, date: string) {
    // 验证订单是否存在且用户有权访问
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        creatorId: userId,
      },
    });

    if (!order) {
      throw new NotFoundException('订单不存在或无权访问');
    }

    const entryDate = new Date(date);

    // 检查是否已经添加过此订单到这一天
    const existingEntry = await this.prisma.calendarEntry.findFirst({
      where: {
        userId,
        orderId,
        date: entryDate,
      },
    });

    if (existingEntry) {
      throw new BadRequestException('此订单已添加到该日期');
    }

    const entry = await this.prisma.calendarEntry.create({
      data: {
        userId,
        orderId,
        date: entryDate,
      },
      include: {
        order: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    });

    return entry;
  }

  // TODO: Task 5.3 - 订单与日历关联 - 从日历移除订单
  async removeOrderFromDate(userId: string, entryId: string) {
    const entry = await this.prisma.calendarEntry.findUnique({
      where: { id: entryId },
      include: {
        order: true,
      },
    });

    if (!entry) {
      throw new NotFoundException('日历条目不存在');
    }

    if (entry.userId !== userId) {
      throw new BadRequestException('只能删除自己的日历条目');
    }

    if (!entry.orderId) {
      throw new BadRequestException('此条目不包含订单');
    }

    await this.prisma.calendarEntry.delete({
      where: { id: entryId },
    });

    return { message: '订单已从日历中移除' };
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 创建基础日历条目
  async createBasicEntry(userId: string, date: string, mealType?: string, note?: string) {
    const entryDate = new Date(date);

    // 验证日期是否有效
    if (isNaN(entryDate.getTime())) {
      throw new BadRequestException('日期格式无效');
    }

    return this.prisma.calendarEntry.create({
      data: {
        userId,
        date: entryDate,
        // 可以添加其他字段如 mealType, note 等，但需要先在schema中定义
      },
      include: {
        dish: {
          select: {
            id: true,
            name: true,
          },
        },
        order: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 查找单个日历条目
  async findOne(id: string, userId: string) {
    const entry = await this.prisma.calendarEntry.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        dish: {
          select: {
            id: true,
            name: true,
          },
        },
        order: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!entry) {
      throw new NotFoundException('日历条目不存在');
    }

    return entry;
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 更新日历条目
  async updateEntry(id: string, userId: string, updateData: { date: string }) {
    const result = await this.prisma.calendarEntry.updateMany({ where: { id, userId }, data: { date: calendarDate(updateData.date) } });
    if (!result.count) throw new NotFoundException('日历条目不存在');
    return { id, date: updateData.date };
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 删除日历条目
  async deleteEntry(id: string, userId: string) {
    // 首先检查条目是否存在且属于用户
    await this.findOne(id, userId);

    await this.prisma.calendarEntry.delete({
      where: { id },
    });

    return { message: '日历条目已删除' };
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 获取订单条目
  async getOrderEntries(userId: string, date?: string) {
    const whereClause: any = {
      userId,
      orderId: { not: null },
    };

    if (date) {
      const targetDate = new Date(date);
      if (isNaN(targetDate.getTime())) {
        throw new BadRequestException('日期格式无效');
      }
      whereClause.date = targetDate;
    }

    return this.prisma.calendarEntry.findMany({
      where: whereClause,
      include: {
        order: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
      orderBy: {
        date: 'asc',
      },
    });
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 添加菜品到日历
  async addDishToCalendar(userId: string, dishId: string, date: string) {
    const entryDate = new Date(date);

    // 验证日期是否有效
    if (isNaN(entryDate.getTime())) {
      throw new BadRequestException('日期格式无效');
    }

    // 验证菜品是否存在且属于用户
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        ownerId: userId,
      },
    });

    if (!dish) {
      throw new NotFoundException('菜品不存在');
    }

    return this.prisma.calendarEntry.create({
      data: {
        userId,
        dishId,
        date: entryDate,
      },
      include: {
        dish: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 获取菜品条目
  async getDishEntries(userId: string, date?: string) {
    const whereClause: any = {
      userId,
      dishId: { not: null },
    };

    if (date) {
      const targetDate = new Date(date);
      if (isNaN(targetDate.getTime())) {
        throw new BadRequestException('日期格式无效');
      }
      whereClause.date = targetDate;
    }

    return this.prisma.calendarEntry.findMany({
      where: whereClause,
      include: {
        dish: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
      orderBy: {
        date: 'asc',
      },
    });
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - 从日历移除菜品
  async removeDishFromDate(userId: string, entryId: string) {
    const entry = await this.prisma.calendarEntry.findUnique({
      where: { id: entryId },
      include: {
        dish: true,
      },
    });

    if (!entry) {
      throw new NotFoundException('日历条目不存在');
    }

    if (entry.userId !== userId) {
      throw new BadRequestException('只能删除自己的日历条目');
    }

    if (!entry.dishId) {
      throw new BadRequestException('此条目不包含菜品');
    }

    await this.prisma.calendarEntry.delete({
      where: { id: entryId },
    });

    return { message: '菜品已从日历中移除' };
  }
}
