import { BadRequestException, Controller, Get, Header, NotFoundException, Param, Post, Req, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import { resolve } from 'path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import { AgentOrJwtGuard } from '../auth/guards/agent-or-jwt.guard';
import { AgentAccess } from '../auth/agent-access';

const types = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' } as const;
export function imageExtension(input: Buffer) {
  const hex = input.subarray(0, 8).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex === '89504e470d0a1a0a') return 'png';
  if (/^GIF8[79]a/.test(input.toString('ascii', 0, 6))) return 'gif';
  if (input.toString('ascii', 0, 4) === 'RIFF' && input.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new BadRequestException('仅支持 JPEG、PNG、WebP 或 GIF 图片');
}

@Controller('uploads')
export class UploadsController {
  private readonly client?: S3Client;
  private readonly bucket?: string;
  constructor(private readonly config: ConfigService) {
    const endpoint = config.get<string>('MINIO_ENDPOINT');
    if (!endpoint) return;
    const url = new URL(endpoint);
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
      throw new Error('MINIO_ENDPOINT must be an HTTP(S) origin without credentials');
    }
    this.bucket = config.getOrThrow('MINIO_BUCKET');
    this.client = new S3Client({ endpoint: url.origin, forcePathStyle: true, region: config.get('MINIO_REGION', 'us-east-1'),
      credentials: { accessKeyId: config.getOrThrow('MINIO_ACCESS_KEY'), secretAccessKey: config.getOrThrow('MINIO_SECRET_KEY') },
      requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  @AgentAccess('write')
  @Post('image')
  @UseGuards(AgentOrJwtGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  async uploadImage(@UploadedFile() file: Express.Multer.File, @Req() req: { user: { id: string } }) {
    if (!file?.buffer?.length) throw new BadRequestException('请选择图片');
    const extension = imageExtension(file.buffer);
    if (!this.client) throw new ServiceUnavailableException('图片存储未配置');
    const filename = randomUUID() + '.' + extension;
    const key = req.user.id + '/' + filename;
    try {
      await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: file.buffer, ContentLength: file.size, ContentType: types[extension] }));
    } catch { throw new ServiceUnavailableException('无法写入图片存储'); }
    return { url: '/api/v1/uploads/image/' + key, filename, size: file.size };
  }

  @Get('image/:owner/:filename')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, max-age=86400')
  async getImage(@Param('owner') owner: string, @Param('filename') filename: string) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(owner) || !/^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/.test(filename)) throw new NotFoundException();
    if (!this.client) throw new ServiceUnavailableException('图片存储未配置');
    const extension = filename.split('.').pop();
    try {
      const { Body, ContentLength } = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: owner + '/' + filename }));
      return new StreamableFile(Body as Readable, { type: types[extension], length: ContentLength });
    } catch (error) {
      if (['NoSuchKey', 'NotFound'].includes(error?.name) || error?.$metadata?.httpStatusCode === 404) throw new NotFoundException();
      throw new ServiceUnavailableException('无法读取图片存储');
    }
  }

  @Get('legacy/:owner/:filename')
  @Header('X-Content-Type-Options', 'nosniff')
  async getLegacy(@Param('owner') owner: string, @Param('filename') filename: string) {
    const root = this.config.get<string>('LEGACY_UPLOAD_DIR');
    const extension = /\.(jpe?g|png|gif|webp)$/i.exec(filename)?.[1]?.toLowerCase()?.replace('jpeg', 'jpg');
    if (!root || !/^[a-zA-Z0-9_-]{1,100}$/.test(owner) || !/^[a-zA-Z0-9_.-]{1,240}$/.test(filename) || !extension) throw new NotFoundException();
    const path = resolve(root, 'images', owner, filename);
    const info = await stat(path).catch(() => undefined);
    if (!info?.isFile()) throw new NotFoundException();
    return new StreamableFile(createReadStream(path), { type: types[extension], length: info.size });
  }
}
