import { IsEmail, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

enum PermissionLevel {
  VIEW = 'VIEW',
  EDIT = 'EDIT',
}

export class ShareOrderDto {
  @ApiProperty({
    description: '目标用户的邮箱地址',
    example: 'friend@example.com',
  })
  @IsEmail()
  targetUserEmail: string;

  @ApiPropertyOptional({
    description: '协作权限级别',
    enum: PermissionLevel,
    example: PermissionLevel.VIEW,
  })
  @IsOptional()
  @IsEnum(PermissionLevel)
  permission?: PermissionLevel;
}
