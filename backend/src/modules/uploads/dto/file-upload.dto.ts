import { ApiProperty } from '@nestjs/swagger';

export class FileUploadDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: '要上传的图片文件（支持 jpg, png, gif 等格式，最大5MB）',
  })
  file: any;
}

export class FileUploadResponseDto {
  @ApiProperty({
    description: '图片的访问 URL',
    example: '/uploads/images/user-id/1234567890-image.jpg',
  })
  url: string;

  @ApiProperty({
    description: '文件名',
    example: '1234567890-image.jpg',
  })
  filename: string;

  @ApiProperty({
    description: '文件大小（字节）',
    example: 1024000,
  })
  size: number;
}
