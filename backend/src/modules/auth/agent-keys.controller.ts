import {
  Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, NotFoundException,
  Param, Post, Request, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AgentKeyScope } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsString, Length } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { hashAgentKey } from './agent-access';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

const summary = { id: true, name: true, scope: true, prefix: true, createdAt: true, expiresAt: true } as const;
const expiresInOptions = [30, 90, 365];
type AuthenticatedRequest = { user: { id: string } };

class CreateAgentKeyDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 80)
  name: string;

  @IsEnum(AgentKeyScope)
  scope: AgentKeyScope;

  @IsIn(expiresInOptions)
  expiresInDays: number;
}

@ApiTags('Agent API Keys')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('auth/agent-keys')
export class AgentKeysController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Request() request: AuthenticatedRequest) {
    return this.prisma.agentApiKey.findMany({
      where: { ownerId: request.user.id }, select: summary,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Request() request: AuthenticatedRequest, @Body() dto: CreateAgentKeyDto) {
    const key = 'cook_agent_' + randomBytes(32).toString('base64url');
    const metadata = await this.prisma.agentApiKey.create({
      data: {
        name: dto.name, scope: dto.scope, ownerId: request.user.id,
        prefix: key.slice(0, 16), tokenHash: hashAgentKey(key),
        expiresAt: new Date(Date.now() + dto.expiresInDays * 86400000),
      },
      select: summary,
    });
    return { ...metadata, key };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@Request() request: AuthenticatedRequest, @Param('id') id: string) {
    const result = await this.prisma.agentApiKey.deleteMany({ where: { id, ownerId: request.user.id } });
    if (!result.count) throw new NotFoundException('Agent API Key not found');
  }
}
