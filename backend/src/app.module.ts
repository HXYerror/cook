import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './shared/prisma/prisma.module';
import { LoggerModule } from './shared/logger/logger.module';
import { LoggingInterceptor } from './shared/interceptors/logging.interceptor';
import { AuthModule } from './modules/auth/auth.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { DishesModule } from './modules/dishes/dishes.module';
import { IngredientsModule } from './modules/ingredients/ingredients.module';
import { MenusModule } from './modules/menus/menus.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { HealthModule } from './modules/health/health.module';
import { OrdersModule } from './modules/orders/orders.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    // 配置模块
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: (env) => {
        if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
        if (typeof env.JWT_SECRET !== 'string' || env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
        const keys = ['MINIO_ENDPOINT', 'MINIO_BUCKET', 'MINIO_ACCESS_KEY', 'MINIO_SECRET_KEY'];
        if ((env.NODE_ENV === 'production' || keys.some(key => env[key])) && keys.some(key => !env[key])) {
          throw new Error('MINIO_ENDPOINT, MINIO_BUCKET, MINIO_ACCESS_KEY and MINIO_SECRET_KEY are required');
        }
        return env;
      },
    }),


    // 核心模块
    PrismaModule,
    LoggerModule,
    HealthModule,
    AuthModule,
    UploadsModule,
    DishesModule,
    IngredientsModule,
    MenusModule,
    CalendarModule,
    OrdersModule,
    NotificationsModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
