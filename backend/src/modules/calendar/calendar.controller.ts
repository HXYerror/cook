import { CalendarShareDto, MoveEntryDto } from './dto/calendar-share.dto';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { CalendarService } from './calendar.service';
import { ManageCalendarEntryDto } from './dto/manage-calendar-entry.dto';
import { ManageCalendarMarkDto } from './dto/manage-calendar-mark.dto';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';

@ApiTags('日历')
@Controller('calendar')
@UseGuards(AgentOrJwtGuard)
@ApiBearerAuth('JWT-auth')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  // TODO: Task 3.1 - CalendarModule 核心功能 - GET /calendar
  @Get('shares')
  shares(@Request() req) { return this.calendarService.shares(req.user.id); }

  @AgentAccess('read')
  @Get('shared/:ownerId')
  shared(@Request() req, @Param('ownerId') ownerId: string, @Query('startDate') start: string, @Query('endDate') end: string) {
    return this.calendarService.shared(ownerId, req.user.id, start, end);
  }

  @Post('shares')
  grant(@Request() req, @Body() dto: CalendarShareDto) { return this.calendarService.grant(req.user.id, dto.email); }

  @Post('shares/:id/revoke')
  revoke(@Request() req, @Param('id') id: string) { return this.calendarService.revoke(req.user.id, id); }

  @AgentAccess('read')
  @Get()
  @ApiOperation({
    summary: '获取日历视图数据',
    description: '获取指定日期范围内的菜单规划',
  })
  @ApiQuery({
    name: 'startDate',
    description: '开始日期',
    example: '2023-11-01',
  })
  @ApiQuery({
    name: 'endDate',
    description: '结束日期',
    example: '2023-11-30',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    schema: {
      type: 'object',
      additionalProperties: {
        type: 'object',
        properties: {
          dishes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                entryId: { type: 'string' },
              },
            },
          },
          marks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                userId: { type: 'string' },
                emoji: { type: 'string' },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: '日期参数错误',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  getCalendar(
    @Request() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('date') date?: string,
  ) {
    // 如果提供了单个date参数，将其作为startDate和endDate使用
    if (date && !startDate && !endDate) {
      const targetDate = new Date(date);
      if (!isNaN(targetDate.getTime())) {
        startDate = date;
        endDate = date;
      }
    }

    return this.calendarService.getCalendarData(
      req.user.id,
      startDate,
      endDate,
    );
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar
  @AgentAccess('write')
  @Post()
  @ApiOperation({
    summary: '创建日历条目',
    description: '创建基本的日历条目',
  })
  @ApiResponse({
    status: 201,
    description: '创建成功',
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  createCalendarEntry(
    @Request() req,
    @Body() createEntryDto: { date: string; mealType?: string; note?: string },
  ) {
    return this.calendarService.createBasicEntry(
      req.user.id,
      createEntryDto.date,
      createEntryDto.mealType,
      createEntryDto.note,
    );
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar/entries
  @Post('entries')
  @HttpCode(200) // 明确设置状态码为 200
  @ApiOperation({
    summary: '在指定日期添加/移除菜品',
    description: '管理日历中的菜品条目',
  })
  @ApiResponse({
    status: 200,
    description: '操作成功',
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 404,
    description: '菜品或条目不存在',
  })
  manageEntry(@Body() manageDto: ManageCalendarEntryDto, @Request() req) {
    return this.calendarService.manageEntry(req.user.id, manageDto);
  }

  // TODO: Task 3.2 - 共享与标记功能 - POST /calendar/marks
  @AgentAccess('write')
  @Post('marks')
  @ApiOperation({
    summary: '添加/更新个性标记',
    description: '在日历上添加或更新表情标记',
  })
  @ApiResponse({
    status: 200,
    description: '操作成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  manageMark(@Body() manageMarkDto: ManageCalendarMarkDto, @Request() req) {
    return this.calendarService.manageMark(req.user.id, manageMarkDto);
  }

  // TODO: Task 3.2 - 共享与标记功能 - POST /calendar/marks/:id/delete
  @Post('marks/:id/delete')
  @HttpCode(200)
  @ApiOperation({
    summary: '删除个性标记',
    description: '删除日历上的表情标记',
  })
  @ApiParam({
    name: 'id',
    description: '标记 ID',
  })
  @ApiResponse({
    status: 200,
    description: '删除成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 404,
    description: '标记不存在',
  })
  removeMark(@Param('id') markId: string, @Request() req) {
    return this.calendarService.removeMark(req.user.id, markId);
  }

  // TODO: Task 5.3 - 订单与日历关联 - POST /calendar/orders
  @AgentAccess('write')
  @Post('orders')
  @ApiOperation({
    summary: '添加订单到日历',
    description: '将指定订单添加到指定日期',
  })
  @ApiResponse({
    status: 201,
    description: '添加成功',
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 404,
    description: '订单不存在',
  })
  addOrderToCalendar(
    @Body() body: { orderId: string; date: string },
    @Request() req,
  ) {
    return this.calendarService.addOrderToDate(
      req.user.id,
      body.orderId,
      body.date,
    );
  }

  // TODO: Task 5.3 - 订单与日历关联 - POST /calendar/orders/:entryId/remove
  @Post('orders/:entryId/remove')
  @ApiOperation({
    summary: '从日历移除订单',
    description: '从指定日期移除订单',
  })
  @ApiParam({
    name: 'entryId',
    description: '日历条目 ID',
  })
  @ApiResponse({
    status: 200,
    description: '移除成功',
  })
  @ApiResponse({
    status: 404,
    description: '条目不存在',
  })
  removeOrderFromCalendar(@Param('entryId') entryId: string, @Request() req) {
    return this.calendarService.removeOrderFromDate(req.user.id, entryId);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - GET /calendar/:id
  @AgentAccess('read')
  @Get('entries/:id')
  @ApiOperation({
    summary: '获取日历条目详情',
    description: '根据ID获取日历条目的详细信息',
  })
  @ApiParam({
    name: 'id',
    description: '日历条目ID',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 404,
    description: '日历条目不存在',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  getCalendarEntry(
    @Request() req,
    @Param('id') id: string,
  ) {
    return this.calendarService.findOne(id, req.user.id);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar/:id/update
  @AgentAccess('write')
  @Post(':id/update')
  @ApiOperation({
    summary: '更新日历条目',
    description: '更新指定的日历条目信息',
  })
  @ApiParam({
    name: 'id',
    description: '日历条目ID',
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
  })
  @ApiResponse({
    status: 404,
    description: '日历条目不存在',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  updateCalendarEntry(
    @Request() req,
    @Param('id') id: string,
    @Body() updateData: MoveEntryDto,
  ) {
    return this.calendarService.updateEntry(id, req.user.id, updateData);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar/:id/delete
  @Post(':id/delete')
  @ApiOperation({
    summary: '删除日历条目',
    description: '删除指定的日历条目',
  })
  @ApiParam({
    name: 'id',
    description: '日历条目ID',
  })
  @ApiResponse({
    status: 200,
    description: '删除成功',
  })
  @ApiResponse({
    status: 404,
    description: '日历条目不存在',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  deleteCalendarEntry(
    @Request() req,
    @Param('id') id: string,
  ) {
    return this.calendarService.deleteEntry(id, req.user.id);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - GET /calendar/orders
  @AgentAccess('read')
  @Get('orders')
  @ApiOperation({
    summary: '获取日历订单',
    description: '获取日历中的订单条目',
  })
  @ApiQuery({
    name: 'date',
    description: '查询指定日期的订单',
    required: false,
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  getCalendarOrders(
    @Request() req,
    @Query('date') date?: string,
  ) {
    return this.calendarService.getOrderEntries(req.user.id, date);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar/dishes
  @AgentAccess('write')
  @Post('dishes')
  @ApiOperation({
    summary: '添加菜品到日历',
    description: '在指定日期添加菜品',
  })
  @ApiResponse({
    status: 201,
    description: '添加成功',
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  addDishToCalendar(
    @Request() req,
    @Body() dishData: { dishId: string; date: string },
  ) {
    return this.calendarService.addDishToCalendar(
      req.user.id,
      dishData.dishId,
      dishData.date,
    );
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - GET /calendar/dishes
  @AgentAccess('read')
  @Get('dishes')
  @ApiOperation({
    summary: '获取日历中的菜品',
    description: '获取日历中的所有菜品或按日期查询',
  })
  @ApiQuery({
    name: 'date',
    required: false,
    description: '按日期查询（格式：YYYY-MM-DD）',
  })
  @ApiResponse({
    status: 200,
    description: '查询成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  getCalendarDishes(
    @Request() req,
    @Query('date') date?: string,
  ) {
    return this.calendarService.getDishEntries(req.user.id, date);
  }

  // TODO: Task 3.1 - CalendarModule 核心功能 - POST /calendar/dishes/:id/delete
  @Post('dishes/:id/delete')
  @ApiOperation({
    summary: '从日历中移除菜品',
    description: '删除指定的日历菜品条目',
  })
  @ApiParam({
    name: 'id',
    description: '日历条目 ID',
  })
  @ApiResponse({
    status: 200,
    description: '删除成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 404,
    description: '日历条目不存在',
  })
  deleteDishFromCalendar(@Param('id') entryId: string, @Request() req) {
    return this.calendarService.removeDishFromDate(req.user.id, entryId);
  }

  // TODO: Task 5.3 - 订单与日历关联 - POST /calendar/orders/:id/delete (for testing)
  @Post('orders/:id/delete')
  @ApiOperation({
    summary: '删除日历订单条目',
    description: '删除指定的日历订单条目',
  })
  @ApiParam({
    name: 'id',
    description: '日历条目 ID',
  })
  @ApiResponse({
    status: 200,
    description: '删除成功',
  })
  @ApiResponse({
    status: 404,
    description: '条目不存在',
  })
  deleteCalendarOrder(@Param('id') entryId: string, @Request() req) {
    return this.calendarService.removeOrderFromDate(req.user.id, entryId);
  }
}
