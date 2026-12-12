import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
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
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { CreateHistoryDto } from './dto/create-history.dto';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';

@ApiTags('菜品')
@Controller('dishes')
@UseGuards(AgentOrJwtGuard)
@ApiBearerAuth('JWT-auth')
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  // TODO: Task 1.1 - DishModule CRUD 功能 - POST /dishes
  @AgentAccess('write')
  @Post()
  @ApiOperation({
    summary: '创建菜品',
    description: '创建一个新的菜品，归属于当前用户',
  })
  @ApiResponse({
    status: 201,
    description: '菜品创建成功',
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  create(@Body() createDishDto: CreateDishDto, @Request() req) {
    return this.dishesService.create(createDishDto, req.user.id);
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - GET /dishes
  @AgentAccess('read')
  @Get()
  @ApiOperation({
    summary: '获取菜品列表',
    description: '获取当前用户有权访问的菜品列表，支持分页和搜索',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: '页码',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: '每页数量',
    example: 10,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: '按菜品名称或描述搜索',
    example: '麻婆豆腐',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  findAll(
    @Request() req,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.dishesService.findAll(req.user.id, pageNum, limitNum, search);
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - GET /dishes/:id
  @AgentAccess('read')
  @Get(':id')
  @ApiOperation({
    summary: '获取菜品详情',
    description: '获取单个菜品的详细信息，包括其所有制作历史',
  })
  @ApiParam({
    name: 'id',
    description: '菜品 ID',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权访问',
  })
  @ApiResponse({
    status: 404,
    description: '菜品不存在',
  })
  findOne(@Param('id') id: string, @Request() req) {
    return this.dishesService.findOne(id, req.user.id);
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - POST /dishes/:id/update
  @AgentAccess('write')
  @Post(':id/update')
  @HttpCode(200)
  @ApiOperation({
    summary: '更新菜品',
    description: '更新菜品信息。只有所有者可以操作',
  })
  @ApiParam({
    name: 'id',
    description: '菜品 ID',
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权修改',
  })
  @ApiResponse({
    status: 404,
    description: '菜品不存在',
  })
  update(
    @Param('id') id: string,
    @Body() updateDishDto: UpdateDishDto,
    @Request() req,
  ) {
    return this.dishesService.update(id, updateDishDto, req.user.id);
  }

  // TODO: Task 1.1 - DishModule CRUD 功能 - POST /dishes/:id/delete
  @Post(':id/delete')
  @HttpCode(200)
  @ApiOperation({
    summary: '删除菜品',
    description: '删除一个菜品。只有所有者可以操作',
  })
  @ApiParam({
    name: 'id',
    description: '菜品 ID',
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
    status: 403,
    description: '无权删除',
  })
  @ApiResponse({
    status: 404,
    description: '菜品不存在',
  })
  remove(@Param('id') id: string, @Request() req) {
    return this.dishesService.remove(id, req.user.id);
  }

  // TODO: Task 1.2 - MakingHistory 功能集成 - POST /dishes/:id/histories
  @AgentAccess('write')
  @Post(':id/histories')
  @ApiOperation({
    summary: '添加制作历史',
    description: '为一个菜品添加一次新的制作历史记录',
  })
  @ApiParam({
    name: 'id',
    description: '菜品 ID',
  })
  @ApiResponse({
    status: 201,
    description: '制作历史添加成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权访问此菜品',
  })
  @ApiResponse({
    status: 404,
    description: '菜品不存在',
  })
  addHistory(
    @Param('id') dishId: string,
    @Body() createHistoryDto: CreateHistoryDto,
    @Request() req,
  ) {
    return this.dishesService.addHistory(dishId, req.user.id, createHistoryDto);
  }

  // TODO: Task 1.2 - MakingHistory 功能集成 - GET /dishes/:id/histories
  @AgentAccess('read')
  @Get(':id/histories')
  @ApiOperation({
    summary: '获取制作历史',
    description: '获取一个菜品的所有制作历史记录',
  })
  @ApiParam({
    name: 'id',
    description: '菜品 ID',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权访问此菜品',
  })
  @ApiResponse({
    status: 404,
    description: '菜品不存在',
  })
  getHistories(@Param('id') dishId: string, @Request() req) {
    return this.dishesService.getHistories(dishId, req.user.id);
  }
}
