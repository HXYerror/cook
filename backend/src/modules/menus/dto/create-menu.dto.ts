import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateMenuDto {
  @ApiProperty({
    description: '菜单名称',
    example: '周末家庭大餐',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: '菜单描述',
    example: '为周六晚上准备的惊喜菜单',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;
}
