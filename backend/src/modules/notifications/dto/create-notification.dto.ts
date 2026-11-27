import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNotificationDto {
  @ApiProperty({
    description: '通知消息内容',
    example: '用户张三邀请你协作订单：晚餐计划',
  })
  @IsString()
  message: string;

  @ApiProperty({
    description: '通知类型',
    example: 'ORDER_SHARE',
  })
  @IsString()
  type: string;

  @ApiPropertyOptional({
    description: '通知附加数据（JSON格式）',
    example: { orderId: 'clxyz123', sharedBy: 'user456' },
  })
  @IsOptional()
  @IsObject()
  payload?: any;

  @ApiPropertyOptional({
    description: '相关实体ID（如订单ID、菜单ID等）',
    example: 'clxyz123',
  })
  @IsOptional()
  @IsString()
  relatedEntityId?: string;

  @ApiProperty({
    description: '接收通知的用户ID',
    example: 'cluser123',
  })
  @IsString()
  userId: string;
}
