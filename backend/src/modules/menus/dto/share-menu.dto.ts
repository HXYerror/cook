import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum } from 'class-validator';

export class ShareMenuDto {
  @ApiProperty({
    description: '被邀请用户的邮箱',
    example: 'friend@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: '权限级别',
    enum: ['VIEW', 'EDIT'],
    example: 'EDIT',
  })
  @IsEnum(['VIEW', 'EDIT'])
  permission: 'VIEW' | 'EDIT';
}
