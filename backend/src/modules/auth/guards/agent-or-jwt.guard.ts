import { ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AGENT_ACCESS, type AgentAccessLevel, hashAgentKey } from '../agent-access';
import { JwtAuthGuard } from './jwt-auth.guard';

@Injectable()
export class AgentOrJwtGuard extends JwtAuthGuard {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { agentKeyId?: string }>();
    const token = request.headers['x-api-key'];
    if (token === undefined) return super.canActivate(context);
    return this.authenticateAgent(context, request, token);
  }

  private async authenticateAgent(context: ExecutionContext, request: Request & { agentKeyId?: string }, token: string | string[]) {
    if (request.headers.authorization || typeof token !== 'string' || !/^cook_agent_[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new UnauthorizedException('Invalid Agent API Key');
    }
    const key = await this.prisma.agentApiKey.findUnique({
      where: { tokenHash: hashAgentKey(token) },
      select: { id: true, expiresAt: true, scope: true, owner: { select: { id: true } } },
    });
    if (!key || key.expiresAt <= new Date()) throw new UnauthorizedException('Invalid Agent API Key');
    const access = this.reflector.get<AgentAccessLevel>(AGENT_ACCESS, context.getHandler());
    if (!access || (access === 'write' && key.scope !== 'READ_WRITE')) {
      throw new ForbiddenException('Agent API Key is not allowed on this operation');
    }
    request.user = key.owner;
    request.agentKeyId = key.id;
    return true;
  }
}
