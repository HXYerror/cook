import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'path';
import { existsSync } from 'fs';
import type { Request, Response, NextFunction } from 'express';

// 注册 tsconfig-paths 以支持路径别名


async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // 全局路由前缀
  app.setGlobalPrefix('api/v1');



  // 全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS 配置
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().use((req: Request, _res: Response, next: NextFunction) => {
    if (req.path.startsWith('/uploads/images/')) req.url = req.url.replace('/uploads/images/', '/api/v1/uploads/legacy/');
    next();
  });

  // Swagger 文档配置
  const config = new DocumentBuilder()
    .setTitle('家庭菜谱 API')
    .setDescription('家庭菜谱应用的后端 API 文档\n\n**文件上传说明**: 对于文件上传接口，请在Swagger UI中点击"Try it out"，然后选择文件进行上传测试。')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: '输入 JWT token',
        in: 'header',
      },
      'JWT-auth', // 这个名字在Controller中引用
    )
    .addApiKey({ type: 'apiKey', in: 'header', name: 'X-API-Key' }, 'AgentApiKey')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // 配置Swagger UI选项以更好地支持文件上传
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });

  const webRoot = resolve(process.env.WEB_ROOT || '../frontend/dist');
  if (existsSync(resolve(webRoot, 'index.html'))) {
    app.useStaticAssets(webRoot, { index: false });
    const express = app.getHttpAdapter().getInstance();
    express.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && !/^\/(api|uploads|assets)(\/|$)/.test(req.path) && req.accepts('html')) {
        return res.sendFile(resolve(webRoot, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
      }
      next();
    });
  }
  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📖 API Documentation: http://localhost:${port}/api/docs`);
}

bootstrap();
