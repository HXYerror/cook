import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString, IsEnum, IsOptional } from 'class-validator';

export class ManageCalendarEntryDto {
  @ApiProperty({
    description: '日期',
    example: '2023-11-21',
    format: 'date',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiProperty({
    description: '菜品 ID（当 action 为 ADD 时可选）',
    example: 'cuid_dish_abcde',
    required: false,
  })
  @IsOptional()
  @IsString()
  dishId?: string;

  @ApiProperty({
    description: '订单 ID（当 action 为 ADD 时可选）',
    example: 'cuid_order_123',
    required: false,
  })
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiProperty({
    description: '日历条目 ID（当 action 为 REMOVE 时需要）',
    example: 'cuid_entry_123',
    required: false,
  })
  @IsOptional()
  @IsString()
  entryId?: string;

  @ApiProperty({
    description: '操作类型',
    enum: ['ADD', 'REMOVE'],
    example: 'ADD',
  })
  @IsEnum(['ADD', 'REMOVE'])
  action: 'ADD' | 'REMOVE';
}
