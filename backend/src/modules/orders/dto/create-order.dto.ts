import { IsString, IsOptional, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrderDto {
  @ApiProperty({
    description: '订单名称',
    example: '晚餐订单',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: '订单描述',
    example: '今晚的家庭聚餐菜单',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: '菜品ID列表',
    example: ['clxyz123', 'clxyz456'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dishIds?: string[];
}
