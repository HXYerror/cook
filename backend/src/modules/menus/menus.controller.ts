import {
  Controller,
  Get,
  Query,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { MenusService } from './menus.service';
import { CreateMenuDto } from './dto/create-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { UpdateMenuDishesDto } from './dto/update-menu-dishes.dto';
import { ShareMenuDto } from './dto/share-menu.dto';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';

@ApiTags('菜单')
@Controller('menus')
@UseGuards(AgentOrJwtGuard)
@ApiBearerAuth('JWT-auth')
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - POST /menus
  @AgentAccess('write')
  @Post()
  @ApiOperation({
    summary: '创建菜单',
    description: '创建一个新的菜单',
  })
  @ApiResponse({
    status: 201,
    description: '菜单创建成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  create(@Body() createMenuDto: CreateMenuDto, @Request() req) {
    return this.menusService.create(createMenuDto, req.user.id);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - GET /menus
  @AgentAccess('read')
  @Get()
  @ApiOperation({
    summary: '获取我的菜单列表',
    description: '获取我创建或协作的所有菜单列表',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  findAll(@Request() req, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.menusService.findAll(req.user.id, page, limit);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - GET /menus/:id
  @AgentAccess('read')
  @Get(':id')
  @ApiOperation({
    summary: '获取菜单详情',
    description: '获取菜单的详细信息，包括菜品和协作者',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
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
    description: '菜单不存在',
  })
  findOne(@Param('id') id: string, @Request() req) {
    return this.menusService.findOne(id, req.user.id);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - POST /menus/:id/update
  @AgentAccess('write')
  @Post(':id/update')
  @HttpCode(200)
  @ApiOperation({
    summary: '更新菜单',
    description: '更新菜单信息。需要是所有者或有EDIT权限的协作者',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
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
    description: '菜单不存在',
  })
  update(
    @Param('id') id: string,
    @Body() updateMenuDto: UpdateMenuDto,
    @Request() req,
  ) {
    return this.menusService.update(id, updateMenuDto, req.user.id);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - POST /menus/:id/delete
  @Post(':id/delete')
  @HttpCode(200)
  @ApiOperation({
    summary: '删除菜单',
    description: '删除菜单。只有所有者可以删除',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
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
    description: '菜单不存在',
  })
  remove(@Param('id') id: string, @Request() req) {
    return this.menusService.remove(id, req.user.id);
  }

  // TODO: Task 2.1 - MenuModule CRUD 与菜品关联 - POST /menus/:id/dishes
  @AgentAccess('write')
  @Post(':id/dishes')
  @HttpCode(200) // 明确设置状态码为 200
  @ApiOperation({
    summary: '向菜单中添加/移除菜品',
    description: '管理菜单中的菜品。需要是所有者或有EDIT权限的协作者',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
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
    description: '菜单或菜品不存在',
  })
  updateDishes(
    @Param('id') menuId: string,
    @Body() updateDishesDto: UpdateMenuDishesDto,
    @Request() req,
  ) {
    return this.menusService.updateDishes(menuId, updateDishesDto, req.user.id);
  }

  // TODO: Task 2.2 - 菜单共享与权限 - POST /menus/:id/share
  @Post(':id/share')
  @ApiOperation({
    summary: '共享菜单',
    description: '邀请其他用户协作编辑或查看菜单',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
  })
  @ApiResponse({
    status: 201,
    description: '分享成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权分享',
  })
  @ApiResponse({
    status: 404,
    description: '菜单或目标用户不存在',
  })
  @ApiResponse({
    status: 409,
    description: '不能分享给自己',
  })
  share(
    @Param('id') menuId: string,
    @Body() shareDto: ShareMenuDto,
    @Request() req,
  ) {
    return this.menusService.share(menuId, shareDto, req.user.id);
  }

  // TODO: Task 2.2 - 菜单共享与权限 - POST /menus/:id/send
  @Post(':id/send')
  @HttpCode(200) // 明确设置状态码为 200
  @ApiOperation({
    summary: '发送菜单给朋友',
    description: '生成一个唯一的、可公开分享的链接',
  })
  @ApiParam({
    name: 'id',
    description: '菜单 ID',
  })
  @ApiResponse({
    status: 200,
    description: '生成链接成功',
  })
  @ApiResponse({
    status: 401,
    description: '未认证',
  })
  @ApiResponse({
    status: 403,
    description: '无权发送',
  })
  @ApiResponse({
    status: 404,
    description: '菜单不存在',
  })
  send(
    @Param('id') menuId: string,
    @Request() req,
  ) {
    return this.menusService.send(menuId, req.user.id);
  }
}
