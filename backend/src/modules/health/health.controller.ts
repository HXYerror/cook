import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { HealthService } from './health.service';

@ApiTags('健康检查')
@Controller()  // 空控制器，路径将由全局前缀和路由决定
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')  // 路径为 /api/v1/live
  @ApiOperation({
    summary: '服务器健康状态检查',
    description: '检查服务器健康状态，用于负载均衡器、监控系统等检测服务可用性',
  })
  @ApiResponse({
    status: 200,
    description: '服务器运行正常',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        timestamp: { type: 'string', example: '2025-06-24T12:00:00.000Z' },
        uptime: { type: 'number', example: 86400 },
        version: { type: 'string', example: '2.1.0' },
        environment: { type: 'string', example: 'production' },
        database: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'connected' },
            responseTime: { type: 'string', example: '12ms' }
          }
        },
        memory: {
          type: 'object',
          properties: {
            used: { type: 'string', example: '245MB' },
            total: { type: 'string', example: '512MB' }
          }
        }
      }
    }
  })
  @ApiResponse({
    status: 503,
    description: '服务器不可用',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'error' },
        timestamp: { type: 'string', example: '2025-06-24T12:00:00.000Z' },
        errors: {
          type: 'array',
          items: { type: 'string' },
          example: ['Database connection failed', 'High memory usage detected']
        }
      }
    }
  })
  async getLiveStatus(@Res() res: Response) {
    const result = await this.healthService.getHealthStatus();
    return res.status(result.httpStatus).json(result.data);
  }
}
