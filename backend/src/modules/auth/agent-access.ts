import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiSecurity } from '@nestjs/swagger';
import { createHash } from 'node:crypto';

export const AGENT_ACCESS = Symbol('agent-access');
export type AgentAccessLevel = 'read' | 'write';

export const AgentAccess = (access: AgentAccessLevel) =>
  applyDecorators(SetMetadata(AGENT_ACCESS, access), ApiSecurity('AgentApiKey'));

export const hashAgentKey = (key: string) => createHash('sha256').update(key).digest('hex');
