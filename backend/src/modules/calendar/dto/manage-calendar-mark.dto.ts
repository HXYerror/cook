import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString } from 'class-validator';

export class ManageCalendarMarkDto {
  @ApiProperty({
    description: '日期',
    example: '2023-11-20',
    format: 'date',
  })
  @IsDateString()
  date: string;

  @ApiProperty({
    description: '标记的表情符号',
    example: '🎉',
  })
  @IsString()
  emoji: string;
}
