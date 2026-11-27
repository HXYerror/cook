import {
  Injectable,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { CustomLoggerService } from '../../shared/logger/logger.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { LoginResponseDto } from './dto/login-response.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private logger: CustomLoggerService,
  ) {}

  // TODO: Task 0.3 - 认证与授权模块 - 实现用户注册
  async register(registerDto: RegisterDto): Promise<RegisterResponseDto> {
    const { email, username, password } = registerDto;

    this.logger.log(`Registration attempt for email: ${email}`, 'AuthService');

    // 检查邮箱是否已存在
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      this.logger.warn(`Registration failed - email already exists: ${email}`, 'AuthService');
      throw new ConflictException('该邮箱已被注册');
    }

    // 哈希密码
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // 创建用户
    const user = await this.prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
      },
    });

    this.logger.logDatabase('CREATE', 'User', user.id, { email, username });
    this.logger.logAuth('REGISTER_SUCCESS', user.id, 'N/A', { email, username });

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // TODO: Task 0.3 - 认证与授权模块 - 实现用户登录
  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const { email, password } = loginDto;

    this.logger.log(`Login attempt for email: ${email}`, 'AuthService');

    // 查找用户
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      this.logger.warn(`Login failed - user not found: ${email}`, 'AuthService');
      this.logger.logAuth('LOGIN_FAILED', 'unknown', 'N/A', { email, reason: 'user_not_found' });
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      this.logger.warn(`Login failed - invalid password: ${email}`, 'AuthService');
      this.logger.logAuth('LOGIN_FAILED', user.id, 'N/A', { email, reason: 'invalid_password' });
      throw new UnauthorizedException('邮箱或密码错误');
    }

    this.logger.log(`Login successful for user: ${user.id}`, 'AuthService');
    this.logger.logAuth('LOGIN_SUCCESS', user.id, 'N/A', { email });

    // 生成 JWT
    const accessToken = await this.generateAccessToken(user.id, user.email);

    return {
      accessToken,
      user: { id: user.id, username: user.username, email: user.email, createdAt: user.createdAt },
    };
  }

  // TODO: Task 0.3 - 认证与授权模块 - JWT 令牌生成
  private async generateAccessToken(
    userId: string,
    email: string,
  ): Promise<string> {
    const payload = { sub: userId, email };
    return this.jwtService.signAsync(payload);
  }

  // TODO: Task 0.3 - 认证与授权模块 - 验证用户身份
  updateAccount(id: string, data: { username?: string; settings?: { weekStart: string } }) {
    if (data.username !== undefined) {
      data.username = data.username.trim();
      if (!data.username) throw new BadRequestException('名称不能为空');
    }
    return this.prisma.user.update({ where: { id }, data, select: { id: true, username: true, email: true, createdAt: true, settings: true } });
  }

  async validateUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        createdAt: true,
        settings: true,
      },
    });
  }
}
