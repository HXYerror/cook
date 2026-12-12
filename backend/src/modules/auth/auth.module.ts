import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AgentKeysController } from './agent-keys.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

function expirySeconds(value: string): number {
  const duration = /^(\d+)([smhd]?)$/.exec(value.trim());
  const units: Record<string, number> = { '': 1, s: 1, m: 60, h: 3600, d: 86400 };
  const seconds = duration ? Number(duration[1]) * units[duration[2]] : 0;
  if (!Number.isSafeInteger(seconds) || seconds < 1) {
    throw new Error('JWT_EXPIRES_IN must be a positive duration, e.g. 3600, 1h or 7d');
  }
  return seconds;
}

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: expirySeconds(configService.get<string>('JWT_EXPIRES_IN', '7d')),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController, AgentKeysController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
