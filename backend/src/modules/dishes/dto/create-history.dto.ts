import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max, Matches } from 'class-validator';

export class CreateHistoryDto {
  @ApiProperty({
    description: '封面图片 URL',
    example: '/uploads/images/user-id/1234567890-dish.jpg',
  })
  @IsOptional()
  @Matches(/^\/api\/v1\/uploads\/image\/[a-zA-Z0-9_-]+\/[a-f0-9-]{36}\.(jpg|png|gif|webp)$/)
  coverImageUrl?: string;

  @ApiProperty({
    description: '制作笔记',
    example: '这次豆瓣酱放多了，有点咸。下次减量。',
    required: false,
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({
    description: '评分 (1-5)',
    example: 4,
    minimum: 1,
    maximum: 5,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;
}
