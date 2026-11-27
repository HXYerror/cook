import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional } from 'class-validator';

export class UpdateMenuDishesDto {
  @ApiProperty({
    description: '要添加的菜品 ID 列表',
    example: ['dish_id_1', 'dish_id_2'],
    required: false,
  })
  @IsOptional()
  @IsArray()
  add?: string[];

  @ApiProperty({
    description: '要移除的菜品 ID 列表',
    example: ['dish_id_3'],
    required: false,
  })
  @IsOptional()
  @IsArray()
  remove?: string[];
}
