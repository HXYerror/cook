import {
  Controller,
  Get,
  Query,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { ManageOrderDishesDto } from './dto/manage-order-dishes.dto';
import { ShareOrderDto } from './dto/share-order.dto';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('orders')
@ApiBearerAuth('JWT-auth')
@UseGuards(AgentOrJwtGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @AgentAccess('write')
  @Post()
  @ApiOperation({ summary: '创建新订单' })
  create(@Body() createOrderDto: CreateOrderDto, @Req() req: any) {
    return this.ordersService.create(createOrderDto, req.user.id);
  }

  @AgentAccess('read')
  @Get()
  @ApiOperation({ summary: '获取订单列表' })
  findAll(@Req() req: any, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.ordersService.findAll(req.user.id, page, limit);
  }

  @AgentAccess('read')
  @Get(':id')
  @ApiOperation({ summary: '获取订单详情' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.findOne(id, req.user.id);
  }

  @AgentAccess('write')
  @Post(':id/update')
  @ApiOperation({ summary: '更新订单' })
  update(
    @Param('id') id: string,
    @Body() updateOrderDto: UpdateOrderDto,
    @Req() req: any,
  ) {
    return this.ordersService.update(id, updateOrderDto, req.user.id);
  }

  @Post(':id/delete')
  @ApiOperation({ summary: '删除订单' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.remove(id, req.user.id);
  }

  @AgentAccess('write')
  @Post(':id/dishes')
  @ApiOperation({ summary: '管理订单中的菜品' })
  manageDishes(
    @Param('id') id: string,
    @Body() manageDto: ManageOrderDishesDto,
    @Req() req: any,
  ) {
    return this.ordersService.manageDishes(id, manageDto, req.user.id);
  }

  @Post(':id/share')
  @ApiOperation({ summary: '分享订单给其他用户' })
  shareOrder(
    @Param('id') id: string,
    @Body() shareDto: ShareOrderDto,
    @Req() req: any,
  ) {
    return this.ordersService.shareOrder(id, shareDto, req.user.id);
  }
}
