import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty({
    description: 'JWT 访问令牌',
  })
  accessToken: string;

  @ApiProperty()
  user: { id: string; username: string; email: string; createdAt: Date };
}
