import { Injectable, LoggerService, LogLevel } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CustomLoggerService implements LoggerService {
  private logLevels: LogLevel[] = ['error', 'warn', 'log', 'verbose', 'debug'];
  private currentLogLevel: LogLevel;

  constructor(private configService: ConfigService) {
    this.currentLogLevel = this.configService.get('LOG_LEVEL', 'log') as LogLevel;
  }

  private shouldLog(level: LogLevel): boolean {
    const currentIndex = this.logLevels.indexOf(this.currentLogLevel);
    const messageIndex = this.logLevels.indexOf(level);
    return messageIndex <= currentIndex;
  }

  private formatMessage(level: LogLevel, message: any, context?: string): string {
    const timestamp = new Date().toISOString();
    const pid = process.pid;
    const contextStr = context ? ` [${context}]` : '';

    return `${timestamp} [${pid}] ${level.toUpperCase()}${contextStr} ${
      typeof message === 'object' ? JSON.stringify(message) : message
    }`;
  }

  log(message: any, context?: string) {
    if (!this.shouldLog('log')) return;

    const formatted = this.formatMessage('log', message, context);
    console.log(formatted);
  }

  error(message: any, trace?: string, context?: string) {
    if (!this.shouldLog('error')) return;

    const formatted = this.formatMessage('error', message, context);
    const fullMessage = trace ? `${formatted}\n${trace}` : formatted;

    console.error(fullMessage);
  }

  warn(message: any, context?: string) {
    if (!this.shouldLog('warn')) return;

    const formatted = this.formatMessage('warn', message, context);
    console.warn(formatted);
  }

  debug(message: any, context?: string) {
    if (!this.shouldLog('debug')) return;

    const formatted = this.formatMessage('debug', message, context);
    console.debug(formatted);
  }

  verbose(message: any, context?: string) {
    if (!this.shouldLog('verbose')) return;

    const formatted = this.formatMessage('verbose', message, context);
    console.log(formatted);
  }

  // 特殊方法：记录 HTTP 请求
  logRequest(req: any, res: any, responseTime?: number) {
    const { method, originalUrl, ip, headers } = req;
    const { statusCode } = res;
    const userAgent = headers['user-agent'] || '';
    const userId = req.user?.id || 'anonymous';

    const logData = {
      type: 'REQUEST',
      method,
      url: originalUrl?.split('?')[0].replace(/\/public-menu\/[^/]+/, '/public-menu/[redacted]'),
      statusCode,
      responseTime: responseTime ? `${responseTime}ms` : 'N/A',
      ip,
      userAgent,
      userId,
      ...(req.agentKeyId ? { agentKeyId: req.agentKeyId } : {}),
      timestamp: new Date().toISOString(),
    };

    this.log(logData, 'HTTP');
  }

  // 特殊方法：记录重要操作
  logOperation(operation: string, userId: string, details?: any) {
    const logData = {
      type: 'OPERATION',
      operation,
      userId,
      details,
      timestamp: new Date().toISOString(),
    };

    this.log(logData, 'OPERATION');
  }

  // 特殊方法：记录数据库操作
  logDatabase(operation: string, table: string, recordId?: string, details?: any) {
    const logData = {
      type: 'DATABASE',
      operation,
      table,
      recordId,
      details,
      timestamp: new Date().toISOString(),
    };

    this.debug(logData, 'DATABASE');
  }

  // 特殊方法：记录认证事件
  logAuth(event: string, userId: string, ip: string, details?: any) {
    const logData = {
      type: 'AUTH',
      event,
      userId,
      ip,
      details,
      timestamp: new Date().toISOString(),
    };

    this.log(logData, 'AUTH');
  }
}
