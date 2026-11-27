import { ApiProperty } from '@nestjs/swagger';

export class RegisterResponseDto {
  @ApiProperty({
    description: '用户唯一标识',
    example: 'cuid_user_12345',
  })
  id: string;

  @ApiProperty({
    description: '用户名',
    example: 'new_user',
  })
  username: string;

  @ApiProperty({
    description: '邮箱地址',
    example: 'user@example.com',
  })
  email: string;

  @ApiProperty({
    description: '创建时间',
    example: '2023-10-27T10:00:00.000Z',
  })
  createdAt: string;
}
