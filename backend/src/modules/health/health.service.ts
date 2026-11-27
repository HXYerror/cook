import { Injectable, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealthStatus() {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();
    const uptime = Math.floor(process.uptime());
    const version = process.env.npm_package_version || '2.1.0';
    const environment = process.env.NODE_ENV || 'development';

    // 内存使用情况
    const memoryUsage = process.memoryUsage();
    const memory = {
      used: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
      total: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`
    };

    const errors: string[] = [];
    let database = { status: 'disconnected', responseTime: 'N/A' };
    let status = 'error';
    let httpStatus = HttpStatus.SERVICE_UNAVAILABLE;

    try {
      // 测试数据库连接
      const dbStartTime = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      const dbResponseTime = Date.now() - dbStartTime;

      database = {
        status: 'connected',
        responseTime: `${dbResponseTime}ms`
      };

      // 数据库连接成功，服务健康
      status = 'ok';
      httpStatus = HttpStatus.OK;
    } catch (error) {
      errors.push('Database connection failed');
      database = {
        status: 'disconnected',
        responseTime: 'N/A'
      };
      status = 'error';
      httpStatus = HttpStatus.SERVICE_UNAVAILABLE;
    }

    const response = {
      status,
      timestamp,
      uptime,
      version,
      environment,
      database,
      memory
    };

    if (errors.length > 0) {
      (response as any).errors = errors;
    }

    return {
      data: response,
      httpStatus
    };
  }
}
