import { IsArray, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ManageOrderDishesDto {
  @ApiPropertyOptional({
    description: '要添加到订单的菜品ID列表',
    example: ['clxyz123', 'clxyz456'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  add?: string[];

  @ApiPropertyOptional({
    description: '要从订单中移除的菜品ID列表',
    example: ['clxyz789'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  remove?: string[];
}
